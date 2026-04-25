"""
Management command: seed_data
-----------------------------
Production-grade data seeder for the django-ecom project.

Usage examples:
    python manage.py seed_data                        # medium profile (default)
    python manage.py seed_data --profile small
    python manage.py seed_data --profile large
    python manage.py seed_data --users=200 --orders=1000
    python manage.py seed_data --reset               # wipe first, then seed
    python manage.py seed_data --reset --profile small

All inserts run inside a single atomic transaction so a mid-run failure
leaves the database unchanged.
"""

from __future__ import annotations

import logging
import random
import uuid
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandParser
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

try:
    from faker import Faker
except ImportError:
    raise ImportError(
        "Faker is required: pip install faker"
    )

# ── App models ──────────────────────────────────────────────────────────────
from products.models import (
    Category,
    Product,
    ProductImage,
    ProductVariant,
    ProductReview,
)
from orders.models import Order, OrderItem, OrderStatusHistory
from cart.models import Cart, CartItem
from addresses.models import Address
from contact.models import ContactMessage

User = get_user_model()

# ── Logger ───────────────────────────────────────────────────────────────────
logger = logging.getLogger(__name__)

# ── Seeding profiles ─────────────────────────────────────────────────────────
PROFILES: dict[str, dict[str, int]] = {
    "small": {
        "users": 20,
        "categories": 6,
        "products": 40,
        "orders": 50,
        "cart_users": 10,
        "contacts": 15,
    },
    "medium": {
        "users": 100,
        "categories": 12,
        "products": 150,
        "orders": 300,
        "cart_users": 40,
        "contacts": 60,
    },
    "large": {
        "users": 500,
        "categories": 20,
        "products": 600,
        "orders": 2000,
        "cart_users": 150,
        "contacts": 200,
    },
}

# ── Real-world product catalogue (used for realistic names) ──────────────────
CATEGORY_CATALOGUE: dict[str, list[str]] = {
    "Electronics": [
        "Wireless Bluetooth Headphones", "Smart LED Desk Lamp", "Portable Phone Charger",
        "USB-C Hub 7-in-1", "Mechanical Keyboard", "Gaming Mouse", "Webcam 4K Ultra",
        "Noise-Cancelling Earbuds", "Smart Watch Series 5", "Laptop Stand Aluminum",
    ],
    "Clothing": [
        "Classic Oxford Shirt", "Slim Fit Chinos", "Merino Wool Sweater",
        "Waterproof Jacket", "Casual Linen Shorts", "Premium Denim Jeans",
        "Crew Neck T-Shirt", "Lightweight Hoodie", "Business Blazer", "Polo Shirt",
    ],
    "Home & Kitchen": [
        "Ceramic Pour-Over Coffee Set", "Bamboo Cutting Board Set", "Non-Stick Frying Pan",
        "Electric Kettle 1.7L", "Stainless Steel Mixing Bowls", "Silicone Baking Mat",
        "Airtight Food Containers", "Cast Iron Skillet 12\"", "Digital Kitchen Scale",
        "Vegetable Mandoline Slicer",
    ],
    "Books": [
        "The Pragmatic Programmer", "Clean Code", "Design Patterns", "Deep Work",
        "Atomic Habits", "Python Crash Course", "The Art of War", "Sapiens",
        "Zero to One", "The Lean Startup",
    ],
    "Sports & Outdoors": [
        "Yoga Mat Non-Slip 6mm", "Resistance Bands Set", "Water Bottle Insulated 32oz",
        "Running Shoes All-Terrain", "Adjustable Dumbbells Pair", "Pull-Up Bar Doorway",
        "Foam Roller Massage", "Hiking Backpack 45L", "Compression Socks", "Jump Rope Speed",
    ],
    "Beauty & Health": [
        "Vitamin C Serum 30ml", "Hyaluronic Acid Moisturizer", "Electric Toothbrush Pro",
        "Collagen Face Mask", "Beard Grooming Kit", "Essential Oil Diffuser",
        "Sunscreen SPF 50", "Protein Powder Vanilla", "Sleep Aid Melatonin",
        "Probiotic Supplement 60-Count",
    ],
}

PARENT_CATEGORIES = list(CATEGORY_CATALOGUE.keys())

SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"]
COLOR_OPTIONS = [
    "Black", "White", "Navy", "Gray", "Red", "Green",
    "Blue", "Yellow", "Pink", "Purple", "Brown", "Beige",
]
CARRIERS = ["FedEx", "UPS", "USPS", "DHL", "Amazon Logistics"]

# ── Helpers ───────────────────────────────────────────────────────────────────


def _d(value: float, places: int = 2) -> Decimal:
    """Round a float to a Decimal with given decimal places."""
    return Decimal(str(value)).quantize(
        Decimal("0." + "0" * places), rounding=ROUND_HALF_UP
    )


def _past_dt(fake: Faker, days_ago_max: int = 730):
    """Return a timezone-aware datetime in the past."""
    return timezone.now() - timedelta(
        days=random.randint(0, days_ago_max),
        hours=random.randint(0, 23),
        minutes=random.randint(0, 59),
    )


def _unique_slug(base: str, existing: set[str]) -> str:
    """Generate a unique slug, appending a counter if necessary."""
    slug = slugify(base)[:45]
    candidate = slug
    counter = 1
    while candidate in existing:
        candidate = f"{slug}-{counter}"
        counter += 1
    existing.add(candidate)
    return candidate


def _unique_sku(prefix: str, existing: set[str]) -> str:
    """Generate a unique SKU."""
    while True:
        sku = f"{prefix}-{uuid.uuid4().hex[:8].upper()}"
        if sku not in existing:
            existing.add(sku)
            return sku


# ═════════════════════════════════════════════════════════════════════════════
# Seeder service class
# ═════════════════════════════════════════════════════════════════════════════


class SeederService:
    """
    Encapsulates all seeding logic in a single, extensible service class.
    Each public `seed_*` method seeds one model group and returns the created
    objects so downstream seeders can reference them.
    """

    def __init__(self, fake: Faker, options: dict[str, Any], stdout):
        self.fake = fake
        self.opts = options
        self.stdout = stdout

        # Shared state to track unique values across the session
        # Preload from DB so the command can be re-run to *append* data safely
        # without requiring --reset.
        self._used_slugs: set[str] = set(Category.objects.values_list("slug", flat=True))
        self._used_slugs.update(Product.objects.values_list("slug", flat=True))

        self._used_skus: set[str] = set(Product.objects.values_list("sku", flat=True))
        self._used_skus.update(ProductVariant.objects.values_list("sku", flat=True))

        self._used_emails: set[str] = set(User.objects.values_list("email", flat=True))
        self._used_usernames: set[str] = set(User.objects.values_list("username", flat=True))

    # ── Internal logging helper ───────────────────────────────────────────

    def _log(self, msg: str) -> None:
        self.stdout.write(f"  {msg}")
        logger.info(msg)

    # ── 1. Users ──────────────────────────────────────────────────────────

    def seed_users(self, count: int) -> list:
        self._log(f"Seeding {count} users …")
        fake = self.fake

        # Always ensure a superuser exists (idempotent)
        if not User.objects.filter(email="admin@store.dev").exists():
            User.objects.create_superuser(
                username="admin",
                email="admin@store.dev",
                password="Admin123!",
                first_name="Store",
                last_name="Admin",
            )
            self._log("  ✓ Superuser admin@store.dev created")

        users_to_create = []
        for _ in range(count):
            first = fake.first_name()
            last = fake.last_name()

            # Unique email
            base_email = f"{first.lower()}.{last.lower()}@{fake.free_email_domain()}"
            email = base_email
            n = 1
            while email in self._used_emails or User.objects.filter(email=email).exists():
                email = f"{first.lower()}.{last.lower()}{n}@{fake.free_email_domain()}"
                n += 1
            self._used_emails.add(email)

            # Unique username
            base_uname = slugify(f"{first}{last}")[:25]
            uname = base_uname
            n = 1
            while uname in self._used_usernames or User.objects.filter(username=uname).exists():
                uname = f"{base_uname}{n}"
                n += 1
            self._used_usernames.add(uname)

            dob = fake.date_of_birth(minimum_age=18, maximum_age=75) if random.random() > 0.2 else None
            phone = fake.phone_number()[:20] if random.random() > 0.15 else None

            user = User(
                username=uname,
                email=email,
                first_name=first,
                last_name=last,
                phone=phone,
                date_of_birth=dob,
                email_verified=random.random() > 0.3,
                is_active=random.random() > 0.05,  # ~5% inactive
            )
            user.set_password("Password1!")
            users_to_create.append(user)

        # bulk_create does not call set_password so passwords are already hashed
        created = User.objects.bulk_create(users_to_create, ignore_conflicts=True)
        self._log(f"  ✓ {len(created)} users created")
        return list(User.objects.filter(is_superuser=False).order_by("id"))

    # ── 2. Categories ─────────────────────────────────────────────────────

    def seed_categories(self) -> list:
        self._log("Seeding categories …")
        created_cats = []

        # Parent categories
        parent_objs: dict[str, Category] = {}
        for name in PARENT_CATEGORIES:
            slug = _unique_slug(name, self._used_slugs)
            cat, is_new = Category.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "description": self.fake.paragraph(nb_sentences=2),
                    "is_active": True,
                },
            )
            parent_objs[name] = cat
            if is_new:
                created_cats.append(cat)

        # Sub-categories (2 per parent)
        for parent_name, parent_obj in parent_objs.items():
            for _ in range(2):
                sub_name = f"{self.fake.word().capitalize()} {parent_name}"[:100]
                slug = _unique_slug(sub_name, self._used_slugs)
                cat, is_new = Category.objects.get_or_create(
                    slug=slug,
                    defaults={
                        "name": sub_name,
                        "description": self.fake.sentence(),
                        "parent": parent_obj,
                        "is_active": random.random() > 0.1,
                    },
                )
                if is_new:
                    created_cats.append(cat)

        self._log(f"  ✓ {len(created_cats)} new categories created")
        return list(Category.objects.filter(is_active=True))

    # ── 3. Products ───────────────────────────────────────────────────────

    def seed_products(self, count: int, categories: list) -> list:
        self._log(f"Seeding {count} products …")
        fake = self.fake

        # Build a flat product name pool from catalogue, then fill remainder with fake
        name_pool: list[str] = []
        for names in CATEGORY_CATALOGUE.values():
            name_pool.extend(names)
        while len(name_pool) < count:
            name_pool.append(fake.bs().title()[:80])

        random.shuffle(name_pool)
        name_pool = name_pool[:count]

        products_to_create = []
        for name in name_pool:
            price = _d(random.uniform(4.99, 999.99))
            compare_price = _d(float(price) * random.uniform(1.1, 1.5)) if random.random() > 0.4 else None
            cost_price = _d(float(price) * random.uniform(0.4, 0.7)) if random.random() > 0.3 else None

            slug = _unique_slug(name, self._used_slugs)
            sku = _unique_sku("PRD", self._used_skus)
            stock = random.randint(0, 500)  # deliberately include 0-stock edge case
            category = random.choice(categories) if random.random() > 0.05 else None  # ~5% no category

            products_to_create.append(Product(
                name=name,
                slug=slug,
                sku=sku,
                description="\n\n".join(fake.paragraphs(nb=3)),
                short_description=fake.sentence(nb_words=12)[:500],
                price=price,
                compare_at_price=compare_price,
                cost_price=cost_price,
                category=category,
                stock_quantity=stock,
                low_stock_threshold=random.choice([5, 10, 15, 20]),
                weight=_d(random.uniform(0.1, 25.0)) if random.random() > 0.2 else None,
                is_active=random.random() > 0.08,
                is_featured=random.random() > 0.85,
                meta_title=name[:100],
                meta_description=fake.sentence(nb_words=20)[:255],
            ))

        created = Product.objects.bulk_create(products_to_create, ignore_conflicts=True)
        self._log(f"  ✓ {len(created)} products created")
        return list(Product.objects.filter(is_active=True))

    # ── 4. Product Variants ───────────────────────────────────────────────

    def seed_variants(self, products: list) -> list:
        self._log("Seeding product variants …")
        variants_to_create = []

        # ~60% of products get variants
        products_with_variants = random.sample(products, k=int(len(products) * 0.6))

        for product in products_with_variants:
            n_variants = random.randint(1, 4)
            combos = set()
            for _ in range(n_variants):
                size = random.choice(SIZE_OPTIONS)
                color = random.choice(COLOR_OPTIONS)
                combo = f"{size} - {color}"
                if combo in combos:
                    continue
                combos.add(combo)

                base_price = float(product.price)
                variant_price = _d(base_price * random.uniform(0.9, 1.3))
                sku = _unique_sku("VAR", self._used_skus)

                variants_to_create.append(ProductVariant(
                    product=product,
                    name=combo,
                    sku=sku,
                    price=variant_price,
                    stock_quantity=random.randint(0, 100),
                    attributes={"size": size, "color": color},
                    is_active=random.random() > 0.1,
                ))

        created = ProductVariant.objects.bulk_create(variants_to_create, ignore_conflicts=True)
        self._log(f"  ✓ {len(created)} variants created")
        return list(ProductVariant.objects.filter(is_active=True))

    # ── 5. Product Images (metadata only — no actual file upload) ─────────

    def seed_product_images(self, products: list) -> None:
        self._log("Seeding product image records …")
        images_to_create = []

        for product in products:
            n_images = random.randint(1, 5)
            for idx in range(n_images):
                images_to_create.append(ProductImage(
                    product=product,
                    # Placeholder path — real uploads handled by the app
                    image=f"products/placeholder_{product.id}_{idx}.jpg",
                    alt_text=f"{product.name} - view {idx + 1}"[:255],
                    is_primary=(idx == 0),
                    sort_order=idx,
                ))

        # Use ignore_conflicts=False here but batch to avoid SQLite row limits
        batch_size = 500
        total = 0
        for i in range(0, len(images_to_create), batch_size):
            batch = images_to_create[i: i + batch_size]
            ProductImage.objects.bulk_create(batch)
            total += len(batch)

        self._log(f"  ✓ {total} product image records created")

    # ── 6. Addresses ──────────────────────────────────────────────────────

    def seed_addresses(self, users: list) -> None:
        self._log(f"Seeding addresses for {len(users)} users …")
        fake = self.fake
        address_types = [c[0] for c in Address.AddressType.choices]
        addresses_to_create = []

        for user in users:
            n_addresses = random.choices([1, 2, 3], weights=[50, 35, 15])[0]
            for i in range(n_addresses):
                addresses_to_create.append(Address(
                    user=user,
                    address_type=random.choice(address_types),
                    is_default=(i == 0),
                    first_name=user.first_name or fake.first_name(),
                    last_name=user.last_name or fake.last_name(),
                    company=fake.company()[:100] if random.random() > 0.7 else "",
                    phone=fake.phone_number()[:20],
                    address_line1=fake.street_address()[:255],
                    address_line2=fake.secondary_address()[:255] if random.random() > 0.6 else "",
                    city=fake.city()[:100],
                    state=fake.state()[:100],
                    postal_code=fake.postcode()[:20],
                    country=fake.country()[:100],
                ))

        batch_size = 500
        total = 0
        for i in range(0, len(addresses_to_create), batch_size):
            Address.objects.bulk_create(addresses_to_create[i: i + batch_size])
            total += len(addresses_to_create[i: i + batch_size])

        self._log(f"  ✓ {total} addresses created")

    # ── 7. Orders & OrderItems ────────────────────────────────────────────

    def seed_orders(self, count: int, users: list, products: list, variants: list) -> list:
        self._log(f"Seeding {count} orders …")
        fake = self.fake

        order_statuses = [c[0] for c in Order.Status.choices]
        payment_statuses = [c[0] for c in Order.PaymentStatus.choices]

        # Weighted status distribution simulating real traffic
        status_weights = [15, 10, 10, 20, 35, 7, 3]   # pending → refunded
        payment_weights = [10, 75, 8, 7]               # pending, paid, failed, refunded

        variant_by_product: dict[int, list[ProductVariant]] = {}
        for v in variants:
            variant_by_product.setdefault(v.product_id, []).append(v)

        created_orders = []
        all_order_items = []
        all_status_histories = []

        used_order_numbers: set[str] = set(
            Order.objects.values_list("order_number", flat=True)
        )

        for _ in range(count):
            user = random.choice(users)
            status = random.choices(order_statuses, weights=status_weights)[0]
            payment_status = random.choices(payment_statuses, weights=payment_weights)[0]

            # Shipping snapshot
            s_first = fake.first_name()
            s_last = fake.last_name()
            s_city = fake.city()
            s_state = fake.state()
            s_country = fake.country()[:100]
            s_postal = fake.postcode()[:20]
            billing_same = random.random() > 0.25

            # Generate unique order number
            while True:
                order_number = f"ORD-{uuid.uuid4().hex[:8].upper()}"
                if order_number not in used_order_numbers:
                    used_order_numbers.add(order_number)
                    break

            # Basket: 1–6 distinct products with realistic distribution
            n_items = random.choices(
                [1, 2, 3, 4, 5, 6],
                weights=[30, 28, 20, 12, 6, 4]
            )[0]
            basket = random.sample(products, k=min(n_items, len(products)))

            subtotal = Decimal("0.00")
            shipping_cost = _d(random.choice([0, 4.99, 7.99, 12.99, 0, 0]))
            tax_rate = Decimal(str(random.choice([0.05, 0.08, 0.10, 0.13])))
            discount = _d(random.choice([0, 5, 10, 15, 0, 0, 0]))

            items_for_order = []
            for product in basket:
                # Optionally attach a variant
                variant = None
                if product.id in variant_by_product and random.random() > 0.3:
                    variant = random.choice(variant_by_product[product.id])

                unit_price = variant.price if variant else product.price
                quantity = random.choices([1, 2, 3, 4, 5], weights=[50, 25, 12, 8, 5])[0]
                total_price = unit_price * quantity
                subtotal += total_price

                items_for_order.append({
                    "product": product,
                    "variant": variant,
                    "product_name": product.name,
                    "product_sku": product.sku,
                    "variant_name": variant.name if variant else "",
                    "quantity": quantity,
                    "unit_price": unit_price,
                    "total_price": total_price,
                })

            tax_amount = (subtotal * tax_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            total = subtotal + shipping_cost + tax_amount - discount

            order = Order(
                order_number=order_number,
                user=user,
                status=status,
                payment_status=payment_status,
                shipping_first_name=s_first,
                shipping_last_name=s_last,
                shipping_email=user.email,
                shipping_phone=fake.phone_number()[:20],
                shipping_address_line1=fake.street_address()[:255],
                shipping_address_line2=fake.secondary_address()[:255] if random.random() > 0.55 else "",
                shipping_city=s_city,
                shipping_state=s_state,
                shipping_postal_code=s_postal,
                shipping_country=s_country,
                billing_same_as_shipping=billing_same,
                billing_first_name="" if billing_same else fake.first_name()[:50],
                billing_last_name="" if billing_same else fake.last_name()[:50],
                billing_address_line1="" if billing_same else fake.street_address()[:255],
                billing_address_line2="",
                billing_city="" if billing_same else fake.city()[:100],
                billing_state="" if billing_same else fake.state()[:100],
                billing_postal_code="" if billing_same else fake.postcode()[:20],
                billing_country="" if billing_same else fake.country()[:100],
                subtotal=subtotal,
                shipping_cost=shipping_cost,
                tax_amount=tax_amount,
                discount_amount=discount,
                total=total,
                notes=fake.sentence() if random.random() > 0.8 else "",
                tracking_number=fake.bothify(text="??#########")[:100] if status in ("shipped", "delivered") else "",
                carrier=random.choice(CARRIERS) if status in ("shipped", "delivered") else "",
            )
            created_orders.append((order, items_for_order))

        # Persist: bulk_create orders first, then items
        self._log("  Persisting orders (bulk insert) …")

        # SQLite has a 999-variable limit; chunk the inserts
        order_objs = [o for o, _ in created_orders]
        batch_size = 200
        saved_orders = []
        for i in range(0, len(order_objs), batch_size):
            saved_orders.extend(
                Order.objects.bulk_create(order_objs[i: i + batch_size])
            )

        self._log(f"  ✓ {len(saved_orders)} orders created")

        # ── Order Items ───────────────────────────────────────────────────
        self._log("  Persisting order items …")
        for order_obj, items_data in zip(saved_orders, [items for _, items in created_orders]):
            for item in items_data:
                all_order_items.append(OrderItem(
                    order=order_obj,
                    product=item["product"],
                    variant=item["variant"],
                    product_name=item["product_name"],
                    product_sku=item["product_sku"],
                    variant_name=item["variant_name"],
                    quantity=item["quantity"],
                    unit_price=item["unit_price"],
                    total_price=item["total_price"],
                ))

        for i in range(0, len(all_order_items), batch_size):
            OrderItem.objects.bulk_create(all_order_items[i: i + batch_size])
        self._log(f"  ✓ {len(all_order_items)} order items created")

        # ── Status History (initial + 0–2 transitions) ────────────────────
        self._log("  Seeding order status history …")
        for order_obj in saved_orders:
            # Initial entry
            all_status_histories.append(OrderStatusHistory(
                order=order_obj,
                status=Order.Status.PENDING,
                note="Order placed",
                created_by=None,
            ))
            # Optional additional transition entries
            if order_obj.status not in (Order.Status.PENDING, Order.Status.CANCELLED):
                all_status_histories.append(OrderStatusHistory(
                    order=order_obj,
                    status=order_obj.status,
                    note=fake.sentence(),
                    created_by=None,
                ))

        for i in range(0, len(all_status_histories), batch_size):
            OrderStatusHistory.objects.bulk_create(all_status_histories[i: i + batch_size])
        self._log(f"  ✓ {len(all_status_histories)} status history entries created")

        return saved_orders

    # ── 8. Carts ──────────────────────────────────────────────────────────

    def seed_carts(self, users_with_carts: list, products: list, variants: list) -> None:
        self._log(f"Seeding carts for {len(users_with_carts)} users …")

        variant_by_product: dict[int, list[ProductVariant]] = {}
        for v in variants:
            variant_by_product.setdefault(v.product_id, []).append(v)

        cart_items_to_create = []
        for user in users_with_carts:
            cart, _ = Cart.objects.get_or_create(user=user)
            n_items = random.randint(1, 5)
            basket = random.sample(products, k=min(n_items, len(products)))
            seen: set[tuple] = set()

            for product in basket:
                variant = None
                if product.id in variant_by_product and random.random() > 0.4:
                    variant = random.choice(variant_by_product[product.id])

                key = (cart.id, product.id, variant.id if variant else None)
                if key in seen:
                    continue
                seen.add(key)

                # Skip if already exists (idempotent)
                if CartItem.objects.filter(cart=cart, product=product, variant=variant).exists():
                    continue

                cart_items_to_create.append(CartItem(
                    cart=cart,
                    product=product,
                    variant=variant,
                    quantity=random.choices([1, 2, 3, 4], weights=[50, 30, 15, 5])[0],
                ))

        CartItem.objects.bulk_create(cart_items_to_create, ignore_conflicts=True)
        self._log(f"  ✓ {len(cart_items_to_create)} cart items created")

    # ── 9. Product Reviews ────────────────────────────────────────────────

    def seed_reviews(self, users: list, products: list) -> None:
        self._log("Seeding product reviews …")
        fake = self.fake

        # Existing review pairs to avoid unique_together violations
        existing_pairs: set[tuple] = set(
            ProductReview.objects.values_list("product_id", "user_id")
        )

        reviews_to_create = []
        # Each reviewer reviews 0–5 products  (skewed toward fewer reviews)
        reviewers = random.sample(users, k=min(int(len(users) * 0.7), len(users)))

        for user in reviewers:
            n_reviews = random.choices([1, 2, 3, 4, 5], weights=[40, 30, 15, 10, 5])[0]
            reviewed_products = random.sample(products, k=min(n_reviews, len(products)))

            for product in reviewed_products:
                pair = (product.id, user.id)
                if pair in existing_pairs:
                    continue
                existing_pairs.add(pair)

                # Skew ratings toward positive (realistic bell curve)
                rating = random.choices([1, 2, 3, 4, 5], weights=[3, 5, 12, 30, 50])[0]
                reviews_to_create.append(ProductReview(
                    product=product,
                    user=user,
                    rating=rating,
                    title=fake.sentence(nb_words=random.randint(4, 8))[:100],
                    comment=fake.paragraph(nb_sentences=random.randint(2, 6)),
                    is_verified_purchase=random.random() > 0.35,
                    is_approved=random.random() > 0.05,
                ))

        batch_size = 500
        total = 0
        for i in range(0, len(reviews_to_create), batch_size):
            ProductReview.objects.bulk_create(
                reviews_to_create[i: i + batch_size], ignore_conflicts=True
            )
            total += len(reviews_to_create[i: i + batch_size])

        self._log(f"  ✓ {total} product reviews created")

    # ── 10. Contact Messages ──────────────────────────────────────────────

    def seed_contacts(self, count: int) -> None:
        self._log(f"Seeding {count} contact messages …")
        fake = self.fake

        subjects = [c[0] for c in ContactMessage.Subject.choices]
        statuses = [c[0] for c in ContactMessage.Status.choices]
        # Realistic status weights: most messages are new or in-progress
        status_weights = [45, 25, 20, 10]

        contacts_to_create = []
        existing_orders = list(
            Order.objects.values_list("order_number", flat=True)[:200]
        )

        for _ in range(count):
            subject = random.choice(subjects)
            status = random.choices(statuses, weights=status_weights)[0]

            # If it's an order-related message, optionally attach a real order number
            order_number = ""
            if subject == "order" and existing_orders and random.random() > 0.4:
                order_number = random.choice(existing_orders)

            contacts_to_create.append(ContactMessage(
                name=fake.name()[:100],
                email=fake.email(),
                phone=fake.phone_number()[:20] if random.random() > 0.5 else "",
                subject=subject,
                order_number=order_number[:32],
                message=fake.paragraph(nb_sentences=random.randint(2, 5)),
                status=status,
                admin_notes=fake.sentence() if status in ("resolved", "closed") else "",
            ))

        ContactMessage.objects.bulk_create(contacts_to_create)
        self._log(f"  ✓ {len(contacts_to_create)} contact messages created")


# ═════════════════════════════════════════════════════════════════════════════
# Management Command
# ═════════════════════════════════════════════════════════════════════════════


class Command(BaseCommand):
    help = (
        "Seed the database with realistic mock data.\n"
        "Profiles: small | medium (default) | large\n"
        "Example: python manage.py seed_data --profile large --reset"
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument(
            "--profile",
            choices=list(PROFILES.keys()),
            default="medium",
            help="Use a preset data volume profile (default: medium).",
        )
        parser.add_argument("--users", type=int, default=None, help="Override user count.")
        parser.add_argument("--orders", type=int, default=None, help="Override order count.")
        parser.add_argument("--products", type=int, default=None, help="Override product count.")
        parser.add_argument("--contacts", type=int, default=None, help="Override contact message count.")
        parser.add_argument(
            "--reset",
            action="store_true",
            default=False,
            help="Wipe all seeded data before re-seeding. USE WITH CAUTION.",
        )
        parser.add_argument(
            "--seed",
            type=int,
            default=42,
            help="Random seed for reproducibility (default: 42).",
        )

    def handle(self, *args, **options) -> None:
        profile_name: str = options["profile"]
        profile = PROFILES[profile_name]

        # Allow per-argument overrides
        n_users = options["users"] or profile["users"]
        n_orders = options["orders"] or profile["orders"]
        n_products = options["products"] or profile["products"]
        n_contacts = options["contacts"] or profile["contacts"]
        n_cart_users = profile["cart_users"]

        random.seed(options["seed"])
        fake = Faker()
        Faker.seed(options["seed"])

        self.stdout.write(self.style.MIGRATE_HEADING(
            f"\n{'═' * 60}\n"
            f"  🌱 seed_data — profile: {profile_name.upper()}\n"
            f"  users={n_users}  products={n_products}  orders={n_orders}\n"
            f"{'═' * 60}\n"
        ))

        try:
            with transaction.atomic():
                if options["reset"]:
                    self._wipe_data()

                seeder = SeederService(fake, options, self.stdout)

                # ── Seed in dependency order ──────────────────────────────
                users = seeder.seed_users(n_users)
                if not users:
                    self.stderr.write("No users available — aborting.")
                    return

                categories = seeder.seed_categories()
                products = seeder.seed_products(n_products, categories)

                if not products:
                    self.stderr.write("No products — aborting.")
                    return

                variants = seeder.seed_variants(products)
                seeder.seed_product_images(products)
                seeder.seed_addresses(users)
                seeder.seed_orders(n_orders, users, products, variants)

                # Cart users = a random subset of all users
                cart_users = random.sample(users, k=min(n_cart_users, len(users)))
                seeder.seed_carts(cart_users, products, variants)

                seeder.seed_reviews(users, products)
                seeder.seed_contacts(n_contacts)

        except Exception as exc:
            self.stderr.write(self.style.ERROR(f"\n✗ Seeding failed — transaction rolled back.\n{exc}"))
            raise

        # ── Summary ───────────────────────────────────────────────────────
        self.stdout.write(self.style.SUCCESS(
            f"\n{'═' * 60}\n"
            f"  ✅ Seeding complete!\n\n"
            f"  Users          : {User.objects.count()}\n"
            f"  Categories     : {Category.objects.count()}\n"
            f"  Products       : {Product.objects.count()}\n"
            f"  Variants       : {ProductVariant.objects.count()}\n"
            f"  Orders         : {Order.objects.count()}\n"
            f"  Order Items    : {OrderItem.objects.count()}\n"
            f"  Carts          : {Cart.objects.count()}\n"
            f"  Addresses      : {Address.objects.count()}\n"
            f"  Reviews        : {ProductReview.objects.count()}\n"
            f"  Contact Msgs   : {ContactMessage.objects.count()}\n"
            f"{'═' * 60}\n"
        ))

    # ── Reset helper ──────────────────────────────────────────────────────

    def _wipe_data(self) -> None:
        self.stdout.write(self.style.WARNING("  ⚠  --reset: wiping existing data …"))

        # Delete in reverse dependency order to respect FK constraints
        OrderStatusHistory.objects.all().delete()
        OrderItem.objects.all().delete()
        Order.objects.all().delete()
        CartItem.objects.all().delete()
        Cart.objects.all().delete()
        ProductReview.objects.all().delete()
        ProductVariant.objects.all().delete()
        ProductImage.objects.all().delete()
        Product.objects.all().delete()
        Category.objects.all().delete()
        Address.objects.all().delete()
        ContactMessage.objects.all().delete()
        # Keep superusers, only remove regular users
        User.objects.filter(is_superuser=False).delete()

        self.stdout.write(self.style.WARNING("  ✓ Data wiped\n"))

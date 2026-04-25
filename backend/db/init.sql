-- MySQL initialization for this project
--
-- Usage (XAMPP/phpMyAdmin):
-- 1) Open phpMyAdmin -> SQL -> paste/run this file
-- 2) Optionally create a dedicated DB user (recommended)
-- 3) Then run Django migrations: `python manage.py migrate`

-- Create the database used by Django (see backend/ecommerce/settings.py)
CREATE DATABASE IF NOT EXISTS `ecommerce_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional: create a dedicated MySQL user for the app.
-- If you prefer using root (the default in settings.py), you can skip this section.
-- NOTE: Some MySQL/XAMPP setups may require running this as an admin/root account.
CREATE USER IF NOT EXISTS 'ecommerce_user'@'localhost' IDENTIFIED BY 'change_me';

GRANT ALL PRIVILEGES ON `ecommerce_db`.* TO 'ecommerce_user'@'localhost';

FLUSH PRIVILEGES;

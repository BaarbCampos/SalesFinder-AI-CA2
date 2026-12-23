CREATE TABLE IF NOT EXISTS beauty_products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  barcode VARCHAR(14) NULL,
  brand VARCHAR(255) NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  variant_description VARCHAR(255) NOT NULL DEFAULT '',
  size_amount DECIMAL(10, 3) NULL,
  size_unit VARCHAR(20) NULL,
  size_label VARCHAR(100) NOT NULL DEFAULT '',
  product_data_source ENUM('open_beauty_facts', 'retailer_feed', 'manual') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_beauty_products_barcode (barcode),
  KEY idx_beauty_products_brand_name (brand, product_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS retailers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  retailer_key VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  market_country_code CHAR(2) NOT NULL,
  delivery_country_code CHAR(2) NULL,
  default_currency CHAR(3) NOT NULL,
  website_host VARCHAR(255) NOT NULL,
  affiliate_network VARCHAR(80) NULL,
  access_status ENUM('pending_approval', 'approved', 'feed_unavailable', 'not_configured') NOT NULL DEFAULT 'pending_approval',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_retailers_key (retailer_key),
  KEY idx_retailers_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS retailer_products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  retailer_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NULL,
  retailer_sku VARCHAR(160) NOT NULL,
  retailer_product_name VARCHAR(255) NOT NULL,
  retailer_size_label VARCHAR(100) NOT NULL DEFAULT '',
  retailer_size_amount DECIMAL(10, 3) NULL,
  retailer_size_unit VARCHAR(20) NULL,
  retailer_barcode VARCHAR(14) NULL,
  product_url VARCHAR(2048) NULL,
  match_status ENUM('unmatched', 'gtin_verified', 'manual_verified') NOT NULL DEFAULT 'unmatched',
  source_updated_at DATETIME NULL,
  last_seen_at DATETIME NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_retailer_products_sku (retailer_id, retailer_sku),
  KEY idx_retailer_products_product (product_id, is_active),
  CONSTRAINT fk_retailer_products_retailer FOREIGN KEY (retailer_id) REFERENCES retailers (id),
  CONSTRAINT fk_retailer_products_product FOREIGN KEY (product_id) REFERENCES beauty_products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS price_observations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  retailer_product_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL,
  price_type ENUM('regular', 'sale', 'member') NOT NULL DEFAULT 'regular',
  availability ENUM('in_stock', 'out_of_stock', 'unknown') NOT NULL DEFAULT 'unknown',
  source_type ENUM('awin', 'rakuten', 'retailer_api', 'manual', 'sample') NOT NULL,
  verification_status ENUM('verified', 'manual', 'sample', 'unverified') NOT NULL,
  observed_at DATETIME NOT NULL,
  fetched_at DATETIME NOT NULL,
  valid_until DATETIME NOT NULL,
  source_reference VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_price_observations_latest (retailer_product_id, fetched_at, id),
  KEY idx_price_observations_validity (verification_status, valid_until),
  CONSTRAINT fk_price_observations_retailer_product FOREIGN KEY (retailer_product_id) REFERENCES retailer_products (id),
  CONSTRAINT chk_price_observations_nonnegative CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO retailers
  (retailer_key, name, market_country_code, delivery_country_code, default_currency, website_host, affiliate_network, access_status)
VALUES
  ('boots_ie', 'Boots Ireland', 'IE', NULL, 'EUR', 'boots.ie', 'awin', 'pending_approval'),
  ('brown_thomas_ie', 'Brown Thomas', 'IE', NULL, 'EUR', 'brownthomas.com', 'linkshare', 'pending_approval'),
  ('arnotts_ie', 'Arnotts', 'IE', NULL, 'EUR', 'arnotts.ie', 'rakuten', 'pending_approval'),
  ('superdrug_uk', 'Superdrug UK (Ireland delivery)', 'GB', 'IE', 'GBP', 'superdrug.com', 'awin', 'pending_approval')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  market_country_code = VALUES(market_country_code),
  delivery_country_code = VALUES(delivery_country_code),
  default_currency = VALUES(default_currency),
  website_host = VALUES(website_host),
  affiliate_network = VALUES(affiliate_network);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(40) NOT NULL,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO schema_migrations (version) VALUES ('20261221_beauty_price_comparison');

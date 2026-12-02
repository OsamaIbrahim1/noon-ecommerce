// Demo catalogue used by `npm run seed:data`.
// Structure: category -> sub-categories -> brands -> products.
// Prices are sample values in EGP; replace them from the admin dashboard.

// product(title, description, price, discount %, stock, specs?)
const p = (title, desc, price, discount, stock, specs) => ({ title, desc, price, discount, stock, specs });

export const catalog = [
  {
    name: "Electronics",
    icon: "💻",
    hue: 215,
    subCategories: [
      {
        name: "Mobile Phones",
        icon: "📱",
        brands: [
          {
            name: "Samsung",
            products: [
              p("Samsung Galaxy A55 5G 8GB/256GB", "6.6-inch Super AMOLED 120Hz display, 50MP triple camera and a 5000mAh battery.", 21999, 8, 40, { color: ["Navy", "Lilac"], storage: ["256GB"] }),
              p("Samsung Galaxy A15 4GB/128GB", "6.5-inch display, 50MP camera and 25W fast charging for everyday use.", 8499, 5, 85, { color: ["Black", "Blue"], storage: ["128GB"] }),
            ],
          },
          {
            name: "Xiaomi",
            products: [
              p("Xiaomi Redmi Note 13 Pro 8GB/256GB", "200MP camera, 6.67-inch AMOLED display and 67W turbo charging.", 17499, 10, 55, { color: ["Black", "Purple"], storage: ["256GB"] }),
              p("Xiaomi Redmi 13C 4GB/128GB", "Large 6.74-inch screen, 50MP camera and a 5000mAh battery at an entry price.", 5999, 0, 120, { color: ["Green", "Black"], storage: ["128GB"] }),
            ],
          },
          {
            name: "Apple",
            products: [
              p("Apple iPhone 15 128GB", "A16 Bionic chip, 48MP main camera and Dynamic Island on a 6.1-inch display.", 52999, 4, 18, { color: ["Black", "Pink", "Blue"], storage: ["128GB"] }),
            ],
          },
        ],
      },
      {
        name: "Laptops",
        icon: "🖥️",
        brands: [
          {
            name: "Lenovo",
            products: [
              p("Lenovo IdeaPad Slim 3 Core i5 16GB/512GB", "15.6-inch FHD laptop with a 12th gen Core i5, 16GB RAM and 512GB SSD.", 28999, 6, 22),
              p("Lenovo LOQ Gaming RTX 4050 16GB/512GB", "15.6-inch 144Hz gaming laptop with Ryzen 7 and RTX 4050 graphics.", 52999, 3, 9),
            ],
          },
          {
            name: "HP",
            products: [
              p("HP 250 G9 Core i3 8GB/256GB", "Reliable 15.6-inch office laptop with fast SSD storage.", 18999, 0, 30),
              p("HP Pavilion 15 Ryzen 5 16GB/512GB", "Thin 15.6-inch laptop with Ryzen 5 and a full HD IPS display.", 31499, 7, 14),
            ],
          },
        ],
      },
      {
        name: "TV & Audio",
        icon: "📺",
        brands: [
          {
            name: "LG",
            products: [
              p("LG 55 inch 4K UHD Smart TV", "webOS smart TV with 4K upscaling, HDR10 and built-in Wi-Fi.", 24999, 12, 16),
            ],
          },
          {
            name: "Sony",
            products: [
              p("Sony WH-CH520 Wireless Headphones", "Bluetooth on-ear headphones with up to 50 hours of battery life.", 2599, 15, 70, { color: ["Black", "Blue"] }),
              p("Sony SRS-XB100 Portable Speaker", "Compact waterproof Bluetooth speaker with a strong bass boost.", 2199, 0, 60, { color: ["Black", "Blue"] }),
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Fashion",
    icon: "👕",
    hue: 340,
    subCategories: [
      {
        name: "Men's Clothing",
        icon: "👔",
        brands: [
          {
            name: "LC Waikiki",
            products: [
              p("Slim Fit Cotton Polo T-Shirt", "Breathable pique cotton polo with a slim fit for work and weekends.", 549, 10, 150, { color: ["Navy", "White", "Grey"], size: ["S", "M", "L", "XL"] }),
              p("Regular Fit Denim Jeans", "Mid-rise regular fit jeans in stretch denim.", 999, 0, 90, { color: ["Blue", "Black"], size: ["30", "32", "34", "36"] }),
            ],
          },
          {
            name: "De Facto",
            products: [
              p("Basic Crew Neck Sweatshirt", "Soft brushed sweatshirt in a relaxed everyday fit.", 749, 20, 110, { color: ["Black", "Grey"], size: ["M", "L", "XL"] }),
            ],
          },
        ],
      },
      {
        name: "Women's Clothing",
        icon: "👗",
        brands: [
          {
            name: "LC Waikiki",
            products: [
              p("Floral Midi Summer Dress", "Lightweight viscose dress with a floral print and adjustable waist.", 899, 15, 70, { color: ["Floral", "Navy"], size: ["S", "M", "L"] }),
              p("High Waist Wide Leg Trousers", "Comfortable high waist trousers with a flowing wide leg.", 849, 0, 65, { color: ["Black", "Beige"], size: ["S", "M", "L"] }),
            ],
          },
          {
            name: "De Facto",
            products: [
              p("Oversize Knit Cardigan", "Warm knit cardigan with button closure.", 1099, 25, 45, { color: ["Cream", "Brown"], size: ["S", "M", "L"] }),
            ],
          },
        ],
      },
      {
        name: "Shoes",
        icon: "👟",
        brands: [
          {
            name: "Nike",
            products: [
              p("Nike Revolution 7 Running Shoes", "Lightweight cushioned running shoes for daily training.", 2899, 10, 50, { color: ["Black", "White"], size: ["40", "41", "42", "43", "44"] }),
            ],
          },
          {
            name: "Adidas",
            products: [
              p("Adidas Runfalcon 3.0 Shoes", "Comfortable everyday running shoes with a breathable mesh upper.", 2399, 0, 55, { color: ["Black", "Grey"], size: ["40", "41", "42", "43"] }),
              p("Adidas Superstar Sneakers", "Classic shell-toe sneakers with a leather upper.", 3499, 5, 35, { color: ["White"], size: ["39", "40", "41", "42", "43"] }),
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Home & Kitchen",
    icon: "🏠",
    hue: 28,
    subCategories: [
      {
        name: "Kitchen Appliances",
        icon: "🍳",
        brands: [
          {
            name: "Tefal",
            products: [
              p("Tefal Easy Fry 4.2L Air Fryer", "Air fryer with 8 presets that cooks with up to 99% less oil.", 4299, 12, 38),
              p("Tefal Non-Stick Frying Pan 28cm", "Thermo-signal frying pan with a durable non-stick coating.", 899, 0, 80),
            ],
          },
          {
            name: "Philips",
            products: [
              p("Philips Daily Collection Blender 600W", "600W blender with a 1.5L jar and ProBlend crush technology.", 1899, 8, 42),
              p("Philips 1.7L Electric Kettle", "Stainless steel kettle with auto shut-off and boil-dry protection.", 999, 0, 64),
            ],
          },
        ],
      },
      {
        name: "Furniture & Decor",
        icon: "🛋️",
        brands: [
          {
            name: "IKEA",
            products: [
              p("Modern LED Floor Lamp", "Slim floor lamp with warm light, ideal for living rooms and corners.", 1299, 10, 28),
              p("Wooden Bookshelf 5 Tier", "Sturdy five tier bookshelf in a natural wood finish.", 2999, 0, 12),
            ],
          },
          {
            name: "Home Centre",
            products: [
              p("Cotton Bed Sheet Set Queen", "Soft 100% cotton bed sheet set with two pillowcases.", 1199, 18, 46, { color: ["White", "Grey", "Blue"] }),
            ],
          },
        ],
      },
      {
        name: "Cleaning",
        icon: "🧹",
        brands: [
          {
            name: "Black+Decker",
            products: [
              p("Black+Decker Vacuum Cleaner 1600W", "Bagless 1600W vacuum cleaner with a washable filter.", 3299, 9, 20),
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Beauty & Personal Care",
    icon: "💄",
    hue: 300,
    subCategories: [
      {
        name: "Skin Care",
        icon: "🧴",
        brands: [
          {
            name: "Nivea",
            products: [
              p("Nivea Soft Moisturizing Cream 200ml", "Light moisturizing cream for face, hands and body with jojoba oil.", 159, 0, 220),
              p("Nivea Sun Protect SPF50 200ml", "Water resistant sunscreen lotion with immediate protection.", 389, 10, 90),
            ],
          },
          {
            name: "Garnier",
            products: [
              p("Garnier Vitamin C Brightening Serum 30ml", "Brightening serum with vitamin C for a more even looking skin tone.", 429, 5, 75),
            ],
          },
        ],
      },
      {
        name: "Makeup",
        icon: "💋",
        brands: [
          {
            name: "Maybelline",
            products: [
              p("Maybelline Lash Sensational Mascara", "Volumizing mascara that fans out lashes for a full look.", 449, 0, 100),
              p("Maybelline Super Stay Matte Ink Lipstick", "Long lasting liquid lipstick with a matte finish.", 389, 10, 130, { color: ["Pioneer", "Lover", "Dreamer"] }),
            ],
          },
        ],
      },
      {
        name: "Hair Care",
        icon: "💇",
        brands: [
          {
            name: "L'Oréal Paris",
            products: [
              p("L'Oréal Elvive Total Repair 5 Shampoo 400ml", "Repairing shampoo for damaged hair.", 189, 0, 180),
            ],
          },
          {
            name: "Dove",
            products: [
              p("Dove Intense Repair Conditioner 350ml", "Deep conditioning treatment for dry and damaged hair.", 169, 10, 140),
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Sports & Fitness",
    icon: "🏋️",
    hue: 150,
    subCategories: [
      {
        name: "Gym Equipment",
        icon: "🏋️",
        brands: [
          {
            name: "Decathlon",
            products: [
              p("Adjustable Dumbbell Set 20kg", "Adjustable dumbbell pair with a secure locking system.", 2499, 8, 25),
              p("Non-Slip Yoga Mat 8mm", "Cushioned non-slip yoga and exercise mat.", 549, 0, 90, { color: ["Purple", "Blue", "Black"] }),
            ],
          },
          {
            name: "Domyos",
            products: [
              p("Domyos Resistance Bands Set of 5", "Five resistance levels for strength and mobility training.", 399, 12, 110),
            ],
          },
        ],
      },
      {
        name: "Sportswear",
        icon: "🎽",
        brands: [
          {
            name: "Puma",
            products: [
              p("Puma Essentials Training T-Shirt", "Quick-dry training t-shirt with a regular fit.", 699, 15, 100, { color: ["Black", "Red", "Grey"], size: ["S", "M", "L", "XL"] }),
              p("Puma Active Joggers", "Tapered joggers in soft stretch fabric.", 1199, 0, 75, { color: ["Black", "Grey"], size: ["M", "L", "XL"] }),
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Books & Stationery",
    icon: "📚",
    hue: 45,
    subCategories: [
      {
        name: "Books",
        icon: "📖",
        brands: [
          {
            name: "Penguin Books",
            products: [
              p("Atomic Habits by James Clear", "Practical strategies to build good habits and break bad ones.", 449, 10, 85),
              p("The Psychology of Money by Morgan Housel", "Timeless lessons on wealth, greed and happiness.", 399, 0, 70),
            ],
          },
          {
            name: "Dar El Shorouk",
            products: [
              p("Ahlam Mostaghanemi: Memory in the Flesh", "Arabic novel, paperback edition.", 180, 0, 60),
            ],
          },
        ],
      },
      {
        name: "Office Supplies",
        icon: "✏️",
        brands: [
          {
            name: "Pilot",
            products: [
              p("Pilot G2 Gel Pens Pack of 12", "Smooth gel ink pens with a comfortable grip.", 349, 5, 140, { color: ["Black", "Blue"] }),
            ],
          },
          {
            name: "Staedtler",
            products: [
              p("Staedtler Noris HB Pencils Box of 12", "Classic HB pencils for school and office.", 119, 0, 200),
            ],
          },
        ],
      },
    ],
  },
];

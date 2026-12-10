import { Product } from "../types/Product";

export const products: Product[] = [
  {
    id: "1",
    name: "Hydrating Moisturiser",
    brand: "CeraVe",
    category: "Skincare",
    price: 18.99,
    barcode: "3337875597388",
    image: "https://cdn11.bigcommerce.com/s-zbz0dr3ysm/images/stencil/500x659/products/1176/6781/3337875597388_CeraVe-Global_MoisturizingCream_16oz-Jar_GP1_FRONT-NoNew__07390.1717753686.png?c=1",
    description: "A gentle daily moisturiser with ceramides and hyaluronic acid for all skin types.",
    rating: 4.8,
    isFavourite: false
  },
  {
    id: "2",
    name: "Foaming Facial Cleanser",
    brand: "CeraVe",
    category: "Skincare",
    price: 14.99,
    barcode: "3337875597357",
    image: "https://cdn.mafrservices.com/pim-content/UAE/media/product/6975619610138/1728724804/6975619610138_main.jpeg",
    description: "A gentle foaming cleanser that removes excess oil without disrupting the skin barrier.",
    rating: 4.7,
    isFavourite: false
  },
  {
    id: "3",
    name: "Vitamin C Serum",
    brand: "The Ordinary",
    category: "Skincare",
    price: 12.50,
    barcode: "0769915196061",
    image: "https://theordinary.com/dw/image/v2/BFKJ_PRD/on/demandware.static/-/Sites-deciem-master/default/dwd0597332/Images/products/The%20Ordinary/rdn-vitamin-c-suspension-23pct-ha-spheres-2pct-30ml.png?sh=800&sm=fit&sw=800",
    description: "A brightening serum with 23% Vitamin C to even skin tone and reduce dark spots.",
    rating: 4.5,
    isFavourite: false
  },
  {
    id: "4",
    name: "Niacinamide 10% + Zinc 1%",
    brand: "The Ordinary",
    category: "Skincare",
    price: 7.99,
    barcode: "0769915190311",
    image: "https://theordinary.com/dw/image/v2/BFKJ_PRD/on/demandware.static/-/Sites-deciem-master/default/dwce8a7cdf/Images/products/The%20Ordinary/rdn-niacinamide-10pct-zinc-1pct-30ml.png?sh=800&sm=fit&sw=800",
    description: "Reduces blemishes and pore appearance. Ideal for oily and acne-prone skin.",
    rating: 4.6,
    isFavourite: false
  },
  {
    id: "5",
    name: "Sauvage Eau de Toilette",
    brand: "Dior",
    category: "Perfume",
    price: 89.99,
    barcode: "3348901250146",
    image: "https://www.dior.com/dw/image/v2/BGXS_PRD/on/demandware.static/-/Sites-master_dior/default/dw0149ba1a/Y0685240/Y0685240_F068524009_E01_RHC.jpg?sw=800",
    description: "A fresh and woody fragrance with bergamot and ambroxan. Iconic masculine scent.",
    rating: 4.7,
    isFavourite: false
  }
];

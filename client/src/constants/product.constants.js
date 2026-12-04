export const PRODUCT_SORTBY = Object.freeze({
    NEWEST: {label: "Newest", value: "createdAt,DESC"},
    OLDEST: {label: "Oldest", value: "createdAt,ASC"},
    PRICE_LOW: {label: "Price: Low to High", value: "price,ASC"},
    PRICE_HIGH: {label: "Price: High to Low", value: "price,DESC"},
    RATING_HIGH: {label: "Highest Rated", value: "rating,DESC"},
    NAME_ASC: {label: "Name: A to Z", value: "name,ASC"},
});

export const PRODUCT_STATUS = Object.freeze({
    COMING_SOON: "Coming Soon",
    AVAILABLE: "Available",
    STOCK_OUT: "Stock Out",
    DISCONTINUED: "Discontinued",
});

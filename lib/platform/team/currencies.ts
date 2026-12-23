/** Only currencies with hundredths, because money is kept as whole pence or cents. */
export const currencyChoices = [
  ["GBP", "British pound (£)"], ["EUR", "Euro (€)"], ["USD", "US dollar ($)"], ["AED", "UAE dirham"], ["AUD", "Australian dollar"], ["BRL", "Brazilian real"], ["CAD", "Canadian dollar"], ["CHF", "Swiss franc"],
  ["CNY", "Chinese yuan"], ["CZK", "Czech koruna"], ["DKK", "Danish krone"], ["HKD", "Hong Kong dollar"], ["INR", "Indian rupee"], ["MXN", "Mexican peso"], ["NOK", "Norwegian krone"], ["NZD", "New Zealand dollar"],
  ["PLN", "Polish zloty"], ["SEK", "Swedish krona"], ["SGD", "Singapore dollar"], ["THB", "Thai baht"], ["TRY", "Turkish lira"], ["ZAR", "South African rand"],
] as const;
export const currencies = currencyChoices.map(([code]) => code);

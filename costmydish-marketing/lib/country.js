/**
 * The country someone sells in: date format, tax name, net weight, date wording, paper and the examples in the label form.
 * Rules of other countries are not built in; the label says so (components/SellingCountry.js). No country chosen yet works as the US.
 */
export const COUNTRIES = {
  US: { name: 'United States', tax: 'Tax', dates: 'mdy', paper: 'letter', weightUnit: 'oz', dateLabel: 'Best by', address: 'Street, city, state, ZIP', price: '$6.00' },
  GB: { name: 'United Kingdom', tax: 'VAT', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, town, postcode', price: '£6.00' },
  CA: { name: 'Canada', tax: 'Tax', dates: 'mdy', paper: 'letter', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, city, province, postal code', price: '$6.00' },
  AU: { name: 'Australia', tax: 'GST', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, suburb, state, postcode', price: '$6.00' },
  NZ: { name: 'New Zealand', tax: 'GST', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, suburb, city, postcode', price: '$6.00' },
  IE: { name: 'Ireland', tax: 'VAT', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, town, Eircode', price: '€6.00' },
  IN: { name: 'India', tax: 'GST', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, city, state, PIN code', price: '₹250' },
  XX: { name: 'Another country', tax: 'Tax', dates: 'dmy', paper: 'a4', weightUnit: 'g', dateLabel: 'Best before', address: 'Street, city, postcode', price: '6.00' },
};

export const COUNTRY_OPTIONS = Object.entries(COUNTRIES).map(([code, { name }]) => [code, name]);
export const isCountry = (code) => typeof code === 'string' && Object.hasOwn(COUNTRIES, code);
export const countryRules = (code) => COUNTRIES[isCountry(code) ? code : 'US'];
export const outsideUS = (code) => isCountry(code) && code !== 'US';

/** The country saved with the account, or '' when it was never chosen. */
export const countryOf = (user) => (isCountry(user?.user_metadata?.country) ? user.user_metadata.country : '');

// The sentence a home-kitchen label must carry, by state. Only states whose own law or rule we have read are here:
// the words are copied from `href` as they stood on CHECKED. `points`: smallest type size the law allows, where it gives one.
export const CHECKED = 'December 23, 2026';

export const STATES = [
  { id: 'AZ', name: 'Arizona', text: 'This product was produced in a home kitchen that may come in contact with common food allergens and pet allergens and is not subject to public health inspection.', also: 'your registration number, the production date and the state’s web address', href: 'https://www.azleg.gov/ars/36/00932.htm', source: 'Arizona Revised Statutes 36-932' },
  { id: 'FL', name: 'Florida', text: 'Made in a cottage food operation that is not subject to Florida’s food safety regulations.', points: 10, href: 'https://m.flsenate.gov/Statutes/500.80', source: 'Florida Statutes 500.80' },
  { id: 'GA', name: 'Georgia', text: 'MADE IN A COTTAGE FOOD OPERATION THAT IS NOT SUBJECT TO STATE FOOD SAFETY INSPECTIONS.', points: 10, href: 'https://rules.sos.ga.gov/gac/40-7-19', source: 'Georgia Rule 40-7-19-.09' },
  { id: 'MD', name: 'Maryland', text: 'Made by a cottage food business that is not subject to Maryland’s food safety regulations.', points: 10, also: 'your phone number, email and the date it was made, if a store sells it', href: 'https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=ghg&section=21-330.1', source: 'Maryland Health-General 21-330.1' },
  { id: 'MN', name: 'Minnesota', text: 'These products are homemade and not subject to state inspection.', also: 'the date it was made, and your registration number or address', href: 'https://www.revisor.mn.gov/statutes/cite/28A.152', source: 'Minnesota Statutes 28A.152' },
  { id: 'MT', name: 'Montana', text: 'Made in a home kitchen that is not subject to retail food establishment regulations or inspections.', points: 11, href: 'https://archive.legmt.gov/bills/mca/title_0500/chapter_0500/part_0010/section_0160/0500-0500-0010-0160.html', source: 'Montana Code 50-50-116' },
  { id: 'SC', name: 'South Carolina', text: 'PROCESSED AND PREPARED BY A HOME-BASED FOOD PRODUCTION OPERATION THAT IS NOT SUBJECT TO SOUTH CAROLINA’S FOOD SAFETY REGULATIONS.', href: 'https://www.scstatehouse.gov/code/t44c001.php', source: 'South Carolina Code 44-1-143' },
  { id: 'TX', name: 'Texas', text: 'THIS PRODUCT WAS PRODUCED IN A PRIVATE RESIDENCE THAT IS NOT SUBJECT TO GOVERNMENTAL LICENSING OR INSPECTION.', also: 'the date it was made, if another vendor sells it', href: 'https://capitol.texas.gov/tlodocs/89R/billtext/html/SB00541F.htm', source: 'Texas Senate Bill 541 (2025)' },
  { id: 'VA', name: 'Virginia', text: 'NOT FOR RESALE PROCESSED AND PREPARED WITHOUT STATE INSPECTION.', also: 'your phone number and the date it was made', href: 'https://law.lis.virginia.gov/vacode/title3.2/chapter51/section3.2-5130/', source: 'Code of Virginia 3.2-5130' },
  { id: 'WA', name: 'Washington', text: 'Made in a home kitchen that has not been subject to standard inspection criteria.', points: 11, also: 'your permit number', href: 'https://app.leg.wa.gov/rcw/default.aspx?cite=69.22.020', source: 'Revised Code of Washington 69.22.020' },
];

/** The state whose exact words these are, or null: one changed word and it is the person's own text. */
export const stateOf = (statement) => STATES.find((state) => state.text === String(statement ?? '').trim()) ?? null;

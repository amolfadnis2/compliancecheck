/**
 * Cities the calculator knows by name: the 8 cities with 50% HRA plus 4 other
 * large cities. `state` is the 2-letter code used for professional tax.
 * Any other city: pick 'other' and give the state code.
 */

export const CITIES = [
  { code: 'mumbai', name: 'Mumbai', state: 'MH', stateName: 'Maharashtra' },
  { code: 'delhi', name: 'Delhi', state: 'DL', stateName: 'Delhi' },
  { code: 'kolkata', name: 'Kolkata', state: 'WB', stateName: 'West Bengal' },
  { code: 'chennai', name: 'Chennai', state: 'TN', stateName: 'Tamil Nadu' },
  { code: 'bengaluru', name: 'Bengaluru', state: 'KA', stateName: 'Karnataka' },
  { code: 'hyderabad', name: 'Hyderabad', state: 'TS', stateName: 'Telangana' },
  { code: 'pune', name: 'Pune', state: 'MH', stateName: 'Maharashtra' },
  { code: 'ahmedabad', name: 'Ahmedabad', state: 'GJ', stateName: 'Gujarat' },
  { code: 'gurugram', name: 'Gurugram', state: 'HR', stateName: 'Haryana' },
  { code: 'noida', name: 'Noida', state: 'UP', stateName: 'Uttar Pradesh' },
  { code: 'jaipur', name: 'Jaipur', state: 'RJ', stateName: 'Rajasthan' },
  { code: 'chandigarh', name: 'Chandigarh', state: 'CH', stateName: 'Chandigarh' },
] as const

export type CityCode = (typeof CITIES)[number]['code'] | 'other'

export function cityByCode(code: string) {
  return CITIES.find((c) => c.code === code)
}

import type { Country } from "../types/satellite/country";
import type { Satellite } from "../types/satellite/satellite";

//Space-Track country codes (some of them are organizations)
export const countryNames: Record<Country, string> = {
  "US": "USA",
  "PRC": "China",
  "CIS": "Russia",
  "USSR": "USSR",
  "UK": "UK",
  "FR": "France",
  "JPN": "Japan",
  "IND": "India",
  "ESA": "ESA",
  "ITSO": "Intelsat",
  "IT": "Italy",
  "GER": "Germany",
  "SKOR": "South Korea",
  "GLOB": "Globalstar",
  "CA": "Canada",
  "SES": "SES",
  "ORB": "Orbcomm",
  "SPN": "Spain",
  "EUTE": "Eutelsat",
  "TURK": "Turkey",
  "AUS": "Australia",
  "ARGN": "Argentina",
  "TWN": "Taiwan",
  "SEAL": "Sea Launch",
  "BRAZ": "Brazil",
  "FIN": "Finland",
  "NOR": "Norway",
  "UAE": "UAE",
  "GREC": "Greece",
  "IM": "Inmarsat",
  "O3B": "O3b",
  "INDO": "Indonesia",
  "SING": "Singapore",
  "SWED": "Sweden",
  "POL": "Poland",
  "SAUD": "Saudi Arabia",
  "AB": "Arabsat",
  "POR": "Portugal",
  "BEL": "Belgium",
  "IRAN": "Iran",
  "NETH": "Netherlands",
  "EGYP": "Egypt",
  "EUME": "Eumetsat",
  "LUXE": "Luxembourg",
  "ISRA": "Israel",
  "THAI": "Thailand",
  "DEN": "Denmark",
  "CHBZ": "China/Brazil",
  "MEX": "Mexico",
  "MALA": "Malaysia",
  "PAKI": "Pakistan",
  "AC": "AsiaSat",
  "NATO": "NATO",
  "BGR": "Bulgaria",
  "SWTZ": "Switzerland",
  "UKR": "Ukraine",
  "RWA": "Rwanda",
  "ALG": "Algeria",
  "KAZ": "Kazakhstan",
  "NIG": "Nigeria",
  "ABS": "ABS",
  "HUN": "Hungary",
  "ASRA": "Austria",
  "MA": "Morocco",
  "CHLE": "Chile",
  "CZCH": "Czechoslovakia",
  "CZE": "Czechia",
  "SAFR": "South Africa",
  "VENZ": "Venezuela",
  "AZER": "Azerbaijan",
  "LTU": "Lithuania",
  "VTNM": "Vietnam",
  "SVN": "Slovenia",
  "FGER": "France/Germany",
  "QAT": "Qatar",
  "STCT": "Singapore/Taiwan",
  "NKOR": "North Korea",
  "RASC": "RascomStar",
  "RP": "Philippines",
  "ECU": "Ecuador",
  "NZ": "New Zealand",
  "PER": "Peru",
  "AGO": "Angola",
  "DJI": "Djibouti",
  "SVK": "Slovakia",
  "FRIT": "France/Italy",
  "HRV": "Croatia",
  "URY": "Uruguay",
  "EST": "Estonia",
  "TMMC": "Turkm./Monaco",
  "BGD": "Bangladesh",
  "BHR": "Bahrain",
  "BWA": "Botswana",
  "IRAQ": "Iraq",
  "SLB": "Solomon Islands",
  "BELA": "Belarus",
  "LAOS": "Laos",
  "NICO": "New ICO",
  "ROM": "Romania",
  "BOL": "Bolivia",
  "USBZ": "USA/Brazil",
  "COL": "Colombia",
  "KWT": "Kuwait",
  "JOR": "Jordan",
  "OTHER": "Other",
};

export const countryColors: Record<Country, string> = {
  "US": "#3B82F6",
  "PRC": "#EF4444",
  "CIS": "#A855F7",
  "USSR": "#F97316",
  "UK": "#06B6D4",
  "FR": "#EC4899",
  "JPN": "#FFFFFF",
  "IND": "#ffe600",
  "ESA": "#22C55E",
  "OTHER": "#777777",
};

const USSR_DISSOLUTION_DATE: Date = new Date("1991-12-26");

export function getCountry(satellite: Satellite): Country {
  if (!satellite.info.country || satellite.info.country === "TBD") return "OTHER"; //TBD is to be determined
  if (satellite.info.country === "CIS") {
    //Space-Track uses CIS for both, so everything launched before the dissolution is USSR
    if (satellite.launchDate < USSR_DISSOLUTION_DATE) return "USSR";
    return "CIS";
  }
  return satellite.info.country;
}

export function getCountryName(country: Country): string {
  return countryNames[country] ?? country;
}

export function getCountryColor(country: Country): string {
  if (countryColors[country]) return countryColors[country];
  //the rest of the countries get a color generated from their code
  let hue = 0;
  for (let i = 0; i < country.length; i++) {
    hue = (hue * 31 + country.charCodeAt(i)) % 360;
  }
  return `hsl(${hue}, 70%, 60%)`;
}

//all the countries that have satellites, the ones with most satellites first
export function getCountries(satellites: Satellite[]): Country[] {
  const counts: Record<Country, number> = {};
  for (const satellite of satellites) {
    const country = getCountry(satellite);
    counts[country] = (counts[country] ?? 0) + 1;
  }
  return Object.keys(counts).sort((a, b) => {
    if (a === "OTHER") return 1;
    if (b === "OTHER") return -1;
    return counts[b] - counts[a];
  });
}

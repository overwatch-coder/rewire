/**
 * Who to call when someone is in danger, by country. Helplines were checked
 * against Find A Helpline (findahelpline.com) in December 2026; emergency
 * numbers against Wikipedia's list of emergency telephone numbers. Check them
 * again before each release, and keep only free, national lines.
 */

/** What kind of help someone needs. */
export type HelpKind =
  | 'suicide' // wants to die, or is hurting themselves
  | 'hurt' // already hurt, such as an overdose: needs an ambulance
  | 'abuse' // someone is hurting them
  | 'violence' // they might hurt someone
  | 'child' // sexual thoughts about children
  | 'general';

export const HELP_KINDS: HelpKind[] = ['suicide', 'hurt', 'abuse', 'violence', 'child', 'general'];

export interface Line {
  name: string;
  /** As people in that country write it. */
  phone: string;
  /** When it is not open all day, every day. */
  hours?: string;
  /** Also answers text messages, at the same number. */
  texts?: boolean;
}

export interface Country {
  code: string;
  name: string;
  /** Ambulance, or every emergency service where one number reaches all of them. */
  emergency: string;
  /** Only when the police have a different number. */
  police?: string;
  /** For someone thinking about suicide, or in emotional crisis. */
  crisis?: Line;
  /** For someone being abused or hurt by another person. */
  abuse?: Line;
}

const WEEKDAYS = 'Weekdays, 9am to 5pm';

export const COUNTRIES: Country[] = [
  { code: 'AR', name: 'Argentina', emergency: '911', crisis: { name: 'Centro de Asistencia al Suicida', phone: '0800 345 1435', hours: '8am to midnight' }, abuse: { name: 'Línea 144', phone: '144' } },
  { code: 'AU', name: 'Australia', emergency: '000', crisis: { name: 'Lifeline', phone: '13 11 14' }, abuse: { name: '1800RESPECT', phone: '1800 737 732' } },
  { code: 'AT', name: 'Austria', emergency: '112', crisis: { name: 'TelefonSeelsorge', phone: '142' }, abuse: { name: 'Frauenhelpline gegen Gewalt', phone: '0800 222 555' } },
  { code: 'BE', name: 'Belgium', emergency: '112', crisis: { name: 'Zelfmoordlijn', phone: '1813' } },
  { code: 'BR', name: 'Brazil', emergency: '192', police: '190', crisis: { name: 'CVV', phone: '188' }, abuse: { name: 'Ligue 180', phone: '180' } },
  { code: 'CA', name: 'Canada', emergency: '911', crisis: { name: '9-8-8 Suicide Crisis Helpline', phone: '988', texts: true } },
  { code: 'CL', name: 'Chile', emergency: '131', police: '133', crisis: { name: 'Línea de Prevención del Suicidio', phone: '*4141' }, abuse: { name: 'Fono Familia', phone: '149' } },
  { code: 'CO', name: 'Colombia', emergency: '123', crisis: { name: 'Línea 106', phone: '106' }, abuse: { name: 'Línea 155', phone: '155' } },
  { code: 'DK', name: 'Denmark', emergency: '112', crisis: { name: 'Livslinien', phone: '70 201 201', hours: '9am to 5am' }, abuse: { name: 'Lev Uden Vold', phone: '1888' } },
  { code: 'FI', name: 'Finland', emergency: '112', crisis: { name: 'MIELI Crisis Helpline', phone: '09 2525 0111' }, abuse: { name: 'Nollalinja', phone: '116 016' } },
  { code: 'FR', name: 'France', emergency: '112', crisis: { name: '3114', phone: '3114' }, abuse: { name: 'Violences Femmes Info', phone: '3919' } },
  { code: 'DE', name: 'Germany', emergency: '112', police: '110', crisis: { name: 'TelefonSeelsorge', phone: '0800 111 0 111' }, abuse: { name: 'Hilfetelefon Gewalt gegen Frauen', phone: '116 016' } },
  { code: 'GH', name: 'Ghana', emergency: '112', crisis: { name: 'Mental Health Authority Helpline', phone: '0800 678 678', hours: WEEKDAYS } },
  { code: 'IN', name: 'India', emergency: '112', crisis: { name: 'Tele MANAS', phone: '14416' }, abuse: { name: 'Women Helpline', phone: '181' } },
  { code: 'IE', name: 'Ireland', emergency: '112', crisis: { name: 'Pieta', phone: '1800 247 247' }, abuse: { name: 'Women’s Aid', phone: '1800 341 900' } },
  { code: 'IT', name: 'Italy', emergency: '112', crisis: { name: 'Telefono Amico', phone: '02 2327 2327' }, abuse: { name: 'Numero Antiviolenza', phone: '1522' } },
  { code: 'JM', name: 'Jamaica', emergency: '110', police: '119', crisis: { name: 'Mental Health and Suicide Prevention Helpline', phone: '888 639 5433' } },
  { code: 'KE', name: 'Kenya', emergency: '112', crisis: { name: 'Befrienders Kenya', phone: '0722 178 177', hours: WEEKDAYS }, abuse: { name: 'COVAW', phone: '0800 720 553' } },
  { code: 'MY', name: 'Malaysia', emergency: '999', crisis: { name: 'Befrienders Kuala Lumpur', phone: '03 7627 2929' }, abuse: { name: 'Talian Kasih', phone: '15999' } },
  { code: 'MX', name: 'Mexico', emergency: '911', crisis: { name: 'Línea de la Vida', phone: '800 911 2000' }, abuse: { name: 'Línea Sin Violencia', phone: '800 108 4053' } },
  { code: 'NL', name: 'Netherlands', emergency: '112', crisis: { name: '113 Zelfmoordpreventie', phone: '113' }, abuse: { name: 'Veilig Thuis', phone: '0800 2000' } },
  { code: 'NZ', name: 'New Zealand', emergency: '111', crisis: { name: '1737, Need to talk?', phone: '1737', texts: true }, abuse: { name: 'Shine', phone: '0508 744 633' } },
  { code: 'NG', name: 'Nigeria', emergency: '112', crisis: { name: 'Asido Foundation', phone: '0902 808 0416' }, abuse: { name: 'WARIF', phone: '0800 9210 0009' } },
  { code: 'NO', name: 'Norway', emergency: '113', police: '112', crisis: { name: 'Mental Helse', phone: '116 123' }, abuse: { name: 'VO-linjen', phone: '116 006' } },
  { code: 'PK', name: 'Pakistan', emergency: '1122', police: '15', crisis: { name: 'Rozan Counseling Helpline', phone: '0304 111 1741', hours: 'Weekdays, 9:30am to 4pm' } },
  { code: 'PE', name: 'Peru', emergency: '106', police: '105', crisis: { name: 'Línea 113', phone: '113' }, abuse: { name: 'Línea 100', phone: '100' } },
  { code: 'PH', name: 'Philippines', emergency: '911', crisis: { name: 'NCMH Crisis Hotline', phone: '1553' } },
  { code: 'PL', name: 'Poland', emergency: '112', crisis: { name: 'Centrum Wsparcia', phone: '800 70 2222' }, abuse: { name: 'Niebieska Linia', phone: '800 120 002' } },
  { code: 'PT', name: 'Portugal', emergency: '112', crisis: { name: 'SNS 24, Linha de Prevenção do Suicídio', phone: '1411' }, abuse: { name: 'Linha de Apoio às Vítimas de Violência Doméstica', phone: '800 202 148' } },
  { code: 'RW', name: 'Rwanda', emergency: '112' },
  { code: 'SG', name: 'Singapore', emergency: '995', police: '999', crisis: { name: 'Samaritans of Singapore', phone: '1767' }, abuse: { name: 'National Anti-Violence Helpline', phone: '1800 777 0000' } },
  { code: 'ZA', name: 'South Africa', emergency: '112', police: '10111', crisis: { name: 'SADAG Suicide Crisis Line', phone: '0800 567 567' }, abuse: { name: 'GBV Command Centre', phone: '0800 428 428' } },
  { code: 'ES', name: 'Spain', emergency: '112', crisis: { name: 'Línea 024', phone: '024' }, abuse: { name: '016', phone: '016' } },
  { code: 'SE', name: 'Sweden', emergency: '112', crisis: { name: 'Mind Självmordslinjen', phone: '90101' }, abuse: { name: 'Kvinnofridslinjen', phone: '116 016' } },
  { code: 'CH', name: 'Switzerland', emergency: '144', police: '117', crisis: { name: 'Die Dargebotene Hand', phone: '143' } },
  { code: 'TZ', name: 'Tanzania', emergency: '112' },
  { code: 'TT', name: 'Trinidad and Tobago', emergency: '811', police: '999', crisis: { name: 'Lifeline', phone: '800 5588' }, abuse: { name: 'National Domestic Violence Hotline', phone: '800 7283' } },
  { code: 'UG', name: 'Uganda', emergency: '112', abuse: { name: 'MIFUMI Helpline', phone: '0800 200 250' } },
  { code: 'GB', name: 'United Kingdom', emergency: '999', crisis: { name: 'Samaritans', phone: '116 123' }, abuse: { name: 'National Domestic Abuse Helpline', phone: '0808 2000 247' } },
  { code: 'US', name: 'United States', emergency: '911', crisis: { name: '988 Suicide & Crisis Lifeline', phone: '988', texts: true }, abuse: { name: 'National Domestic Violence Hotline', phone: '1 800 799 7233' } },
  { code: 'ZM', name: 'Zambia', emergency: '999', crisis: { name: 'Lifeline Zambia', phone: '933' }, abuse: { name: 'Lifeline Zambia', phone: '933' } },
  { code: 'ZW', name: 'Zimbabwe', emergency: '999', abuse: { name: 'Musasa', phone: '08080074' } },
];

/** For anywhere else. Mobile phones connect 112 to the local emergency service almost everywhere. */
export const ELSEWHERE: Country = { code: '', name: 'another country', emergency: '112' };

/** Time zones of the countries in COUNTRIES, from the IANA time zone database. */
export const ZONES: Record<string, string[]> = {
  US: ['America/New_York', 'America/Detroit', 'America/Kentucky/Louisville', 'America/Kentucky/Monticello', 'America/Indiana/Indianapolis', 'America/Indiana/Vincennes', 'America/Indiana/Winamac', 'America/Indiana/Marengo', 'America/Indiana/Petersburg', 'America/Indiana/Vevay', 'America/Chicago', 'America/Indiana/Tell_City', 'America/Indiana/Knox', 'America/Menominee', 'America/North_Dakota/Center', 'America/North_Dakota/New_Salem', 'America/North_Dakota/Beulah', 'America/Denver', 'America/Boise', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla', 'America/Yakutat', 'America/Nome', 'America/Adak', 'Pacific/Honolulu', 'America/Fort_Wayne', 'America/Indianapolis', 'America/Knox_IN', 'America/Louisville', 'Navajo', 'US/Alaska', 'US/Aleutian', 'US/Arizona', 'US/Central', 'US/East-Indiana', 'US/Eastern', 'US/Hawaii', 'US/Michigan', 'US/Mountain', 'US/Pacific'],
  CA: ['America/St_Johns', 'America/Halifax', 'America/Glace_Bay', 'America/Moncton', 'America/Goose_Bay', 'America/Blanc-Sablon', 'America/Toronto', 'America/Iqaluit', 'America/Atikokan', 'America/Winnipeg', 'America/Resolute', 'America/Rankin_Inlet', 'America/Regina', 'America/Swift_Current', 'America/Edmonton', 'America/Cambridge_Bay', 'America/Inuvik', 'America/Vancouver', 'America/Creston', 'America/Dawson_Creek', 'America/Fort_Nelson', 'America/Whitehorse', 'America/Dawson', 'Canada/Atlantic', 'Canada/Central', 'Canada/Eastern', 'Canada/Mountain', 'Canada/Newfoundland', 'Canada/Pacific', 'Canada/Saskatchewan', 'Canada/Yukon'],
  GB: ['Europe/London', 'Europe/Belfast', 'GB'],
  IE: ['Europe/Dublin', 'Eire'],
  AU: ['Australia/Lord_Howe', 'Antarctica/Macquarie', 'Australia/Hobart', 'Australia/Melbourne', 'Australia/Sydney', 'Australia/Broken_Hill', 'Australia/Brisbane', 'Australia/Lindeman', 'Australia/Adelaide', 'Australia/Darwin', 'Australia/Perth', 'Australia/Eucla', 'Australia/ACT', 'Australia/NSW', 'Australia/North', 'Australia/Queensland', 'Australia/South', 'Australia/Tasmania', 'Australia/Victoria', 'Australia/West'],
  NZ: ['Pacific/Auckland', 'Pacific/Chatham', 'NZ'],
  ZA: ['Africa/Johannesburg'],
  GH: ['Africa/Accra'],
  NG: ['Africa/Lagos'],
  KE: ['Africa/Nairobi'],
  UG: ['Africa/Kampala'],
  TZ: ['Africa/Dar_es_Salaam'],
  ZM: ['Africa/Lusaka'],
  ZW: ['Africa/Harare'],
  RW: ['Africa/Kigali'],
  IN: ['Asia/Kolkata', 'Asia/Calcutta'],
  PK: ['Asia/Karachi'],
  PH: ['Asia/Manila'],
  SG: ['Asia/Singapore', 'Singapore'],
  MY: ['Asia/Kuala_Lumpur', 'Asia/Kuching'],
  FR: ['Europe/Paris'],
  BE: ['Europe/Brussels'],
  CH: ['Europe/Zurich'],
  DE: ['Europe/Berlin', 'Europe/Busingen'],
  AT: ['Europe/Vienna'],
  NL: ['Europe/Amsterdam'],
  ES: ['Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary'],
  PT: ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores', 'Portugal'],
  IT: ['Europe/Rome'],
  BR: ['America/Noronha', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Araguaina', 'America/Maceio', 'America/Bahia', 'America/Sao_Paulo', 'America/Campo_Grande', 'America/Cuiaba', 'America/Santarem', 'America/Porto_Velho', 'America/Boa_Vista', 'America/Manaus', 'America/Eirunepe', 'America/Rio_Branco', 'Brazil/East', 'Brazil/West', 'Brazil/Acre', 'Brazil/DeNoronha'],
  MX: ['America/Mexico_City', 'America/Cancun', 'America/Merida', 'America/Monterrey', 'America/Matamoros', 'America/Chihuahua', 'America/Ciudad_Juarez', 'America/Ojinaga', 'America/Mazatlan', 'America/Bahia_Banderas', 'America/Hermosillo', 'America/Tijuana', 'Mexico/General', 'Mexico/BajaNorte', 'Mexico/BajaSur'],
  AR: ['America/Argentina/Buenos_Aires', 'America/Argentina/Cordoba', 'America/Argentina/Salta', 'America/Argentina/Jujuy', 'America/Argentina/Tucuman', 'America/Argentina/Catamarca', 'America/Argentina/La_Rioja', 'America/Argentina/San_Juan', 'America/Argentina/Mendoza', 'America/Argentina/San_Luis', 'America/Argentina/Rio_Gallegos', 'America/Argentina/Ushuaia', 'America/Buenos_Aires', 'America/Cordoba', 'America/Catamarca', 'America/Jujuy', 'America/Mendoza'],
  CO: ['America/Bogota'],
  CL: ['America/Santiago', 'America/Coyhaique', 'America/Punta_Arenas', 'Pacific/Easter', 'Chile/Continental', 'Chile/EasterIsland'],
  PE: ['America/Lima'],
  JM: ['America/Jamaica', 'Jamaica'],
  TT: ['America/Port_of_Spain'],
  SE: ['Europe/Stockholm'],
  NO: ['Europe/Oslo'],
  DK: ['Europe/Copenhagen'],
  FI: ['Europe/Helsinki'],
  PL: ['Europe/Warsaw', 'Poland'],
};

const ZONE_COUNTRY = new Map(Object.entries(ZONES).flatMap(([code, zones]) => zones.map((zone) => [zone, code] as const)));

export const countryByCode = (code: string | undefined) => COUNTRIES.find((country) => country.code === code);

/**
 * Where the phone is, from its time zone, which phones set by themselves. The
 * language setting is only a fallback, as many people abroad keep "English (US)".
 * Never uses location or the internet.
 */
export function phoneCountry(): Country | undefined {
  try {
    const { timeZone, locale } = Intl.DateTimeFormat().resolvedOptions();
    const byZone = countryByCode(ZONE_COUNTRY.get(timeZone));
    if (byZone) return byZone;
    return countryByCode(/[-_]([A-Z]{2})\b/.exec(locale)?.[1]);
  } catch {
    return undefined;
  }
}

/** Digits for a tel: or sms: link. */
export const dialable = (phone: string) => phone.replace(/[^\d+*#]/g, '');

export interface Contact {
  id: string;
  name: string;
  phone: string;
}

export type Action =
  | { type: 'line'; title: string; line: Line; reason: string }
  | { type: 'emergency'; title: string; number: string; reason: string }
  | { type: 'contact'; contact: Contact }
  | { type: 'stop-it-now' };

/** The ways to get help, best first. */
export function helpFor(kind: HelpKind, country: Country, contacts: Contact[]): Action[] {
  const crisis: Action[] = country.crisis ? [{ type: 'line', title: country.crisis.name, line: country.crisis, reason: 'Free and private. Someone will listen.' }] : [];
  const abuse: Action[] = country.abuse ? [{ type: 'line', title: country.abuse.name, line: country.abuse, reason: 'Free and private. They help people being hurt at home.' }] : [];
  const ambulance: Action = { type: 'emergency', title: 'Emergency services', number: country.emergency, reason: 'If you or anyone is in danger right now.' };
  const police: Action = country.police
    ? { type: 'emergency', title: 'Police', number: country.police, reason: 'If someone is in danger right now.' }
    : ambulance;
  const people: Action[] = contacts.map((contact) => ({ type: 'contact', contact }));
  switch (kind) {
    case 'hurt': return [{ ...ambulance, reason: 'Get medical help now, even if you feel fine.' }, ...people, ...crisis];
    case 'abuse': return [...abuse, police, ...crisis, ...people];
    case 'violence': return [...crisis, ...people, police];
    case 'child': return [{ type: 'stop-it-now' }, ...crisis];
    case 'suicide': return [...crisis, ...people, ambulance];
    case 'general': return [...people, ...crisis, ...abuse, ambulance];
  }
}

/** A text to someone trusted. It says nothing about this app. */
export const TEXT_TO_CONTACT = 'I’m having a really hard time right now. Can you call me?';

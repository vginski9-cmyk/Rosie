// THE OTHER PLACES A COLLEGE'S CLASSES MEET — a high school, a hospital, a county center — seeded as
// campuses beside the main one, so an offering can be planned there ("at — where?" on the goal page,
// "Where it meets" on the offering page, the Where column on Programs, the map). Each is placed by its
// town through the gazetteer until someone types coordinates.
import type { PrismaClient } from "@prisma/client";
import { geocodeOffline } from "../src/lib/geo";

export const OTHER_CAMPUSES: Record<string, { name: string; address: string; city: string; state: string; zip: string; notes: string }[]> = {
  "Carteret Community College": [
    // Nurse Aide I's alternate locations, as the owner gave them (2026-10-21).
    { name: "East Carteret High School (ECHS)", address: "3263 US-70 East", city: "Beaufort", state: "NC", zip: "28516", notes: "Nurse Aide I classes meet here." },
    { name: "Carteret Health Care (CHC)", address: "3500 Arendell St", city: "Morehead City", state: "NC", zip: "28557", notes: "Nurse Aide I classes meet at the hospital, which is also a clinical site (CCC-H01)." },
  ],
  "Craven Community College": [
    // The college's second campus (its site; the Nurse Aide workbook names "Havelock Campus – Redd Bldg" as a class location, 2026-10-27). The high-school site is not named.
    { name: "Havelock Campus", address: "305 Cunningham Blvd", city: "Havelock", state: "NC", zip: "28532", notes: "Nurse Aide I classes meet here (Redd Bldg) as well as at the New Bern campus (Perdue Bldg); which sections run where is not on record." },
  ],
  "College of The Albemarle": [
    // The college's other three locations (its location pages, 2026-11-12). Medical Office Administration is online with its labs in Owens 211 at Elizabeth City.
    { name: "COA – Edenton-Chowan", address: "118 Blades St", city: "Edenton", state: "NC", zip: "27932", notes: "The Chowan County location." },
    { name: "COA – Currituck", address: "107 College Way", city: "Barco", state: "NC", zip: "27917", notes: "The Currituck County location in the Currituck Community Park at Barco (aviation, machining and drafting labs)." },
    { name: "COA – Dare", address: "205 Highway 64 S", city: "Manteo", state: "NC", zip: "27954", notes: "The Dare County location at Manteo." },
  ],
  "Pitt Community College": [
    // The college's Greenville location (its directory and campus-map pages, 2026-11-10). Electrical Systems Technology is taught in the Vernon E. White Building on the Winterville campus.
    { name: "Greenville Center", address: "3107 S Memorial Dr", city: "Greenville", state: "NC", zip: "27834", notes: "Continuing education, the Small Business Center and law-enforcement training; the continuing-education electrical wiring classes are scheduled from here. Electrical Systems Technology's labs are in the Vernon E. White Building at Winterville." },
  ],
  "Forsyth Technical Community College": [
    // The college's other locations (its locations page and the 2025–26 catalog's campus-locations page, 2026-11-18). Electrical
    // Systems Technology is at the Main Campus (2100 Silas Creek Pkwy); the apprenticeship meets in the Robert L. Strickland
    // Center there (1615 Miller St). The Transportation Technology Center, the aviation lab and the Innovation Quarter site are not seeded.
    { name: "West Campus", address: "1300 Bolton St", city: "Winston-Salem", state: "NC", zip: "27103", notes: "Workforce Continuing Education: the Electrical: Installation/Troubleshooting evening course (room 17) and a Tue/Thu Level 2 section of the FCECA apprenticeship meet here." },
    { name: "Mazie S. Woodruff Center", address: "4905 Lansing Dr", city: "Winston-Salem", state: "NC", zip: "27105", notes: "The college's northeast Winston-Salem center (1998)." },
    { name: "Grady P. Swisher Center", address: "1108 Swisher Center Rd", city: "Kernersville", state: "NC", zip: "27284", notes: "The Kernersville center." },
    { name: "Stokes County Center", address: "1165 Dodgetown Rd", city: "Walnut Cove", state: "NC", zip: "27052", notes: "The Stokes County center at Walnut Cove." },
    { name: "Northwest Forsyth Center", address: "3111 Big Oaks Dr", city: "King", state: "NC", zip: "27021", notes: "The northwest Forsyth County center at King." },
  ],
  "Gaston College": [
    // The college's other two campuses (its locations page, 2026-12-01). Computer-Integrated Machining is taught on the Dallas
    // Campus, in the Center for Advanced Manufacturing (870 Gastonia Technology Pkwy, in the technology park beside the campus);
    // no machining offering was found at either of these.
    { name: "Lincoln Campus", address: "511 S Aspen St", city: "Lincolnton", state: "NC", zip: "28092", notes: "The Lincoln County campus at Lincolnton (the locations page gives ZIP 28092; the college's 2026 Quick Facts prints 28093). No machining offering was found here." },
    { name: "Kimbrell Campus", address: "7220 Wilkinson Blvd", city: "Belmont", state: "NC", zip: "28012", notes: "The Belmont campus, with the Textile Technology Center and the Fiber Innovation Center. No machining offering was found here." },
  ],
  "Cape Fear Community College": [
    // The college's other locations (its site, 2026-10-22). Electrical Systems Technology is a North Campus program.
    { name: "North Campus", address: "4500 Blue Clay Rd", city: "Castle Hayne", state: "NC", zip: "28429", notes: "Electrical Systems Technology's home: its labs and the fall 2026 evening sections. McKeithan Center is Building NA; the Advanced & Emerging Technologies building holds sciences, HVAC and sustainable-technology labs." },
    { name: "Burgaw Center", address: "100 E Industrial Dr", city: "Burgaw", state: "NC", zip: "28425", notes: "Pender County center; the June 2026 announcement lists the new electrical evening courses here too." },
    { name: "Alston W. Burke Center (Surf City)", address: "621 NC Highway 210 E", city: "Hampstead", state: "NC", zip: "28443", notes: "The Surf City center (the college warns not to locate it with Google Maps); the June 2026 announcement lists the new electrical evening courses here too." },
  ],
};
export async function seedOtherCampuses(prisma: PrismaClient): Promise<number> {
  let n = 0;
  for (const [name, places] of Object.entries(OTHER_CAMPUSES)) {
    const inst = await prisma.institution.findFirst({ where: { name }, select: { id: true } });
    if (!inst) continue;
    for (const c of places) {
      const loc = geocodeOffline({ city: c.city, state: c.state });
      await prisma.campus.create({ data: { institutionId: inst.id, ...c, isMain: false, ...(loc ? { lat: loc.lat, lng: loc.lng, geoSource: loc.source } : {}) } });
      n++;
    }
  }
  return n;
}

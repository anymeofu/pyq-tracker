// Chill mode data: INI PYQ topics per exam, already tagged with the exam they were asked in.
// Source: Marrow "Schema" topic lists, filtered by exam and by subject (screenshots, read in the
// order they were taken: AIIMS 2017, 2018, 2019, then INICET 2020 to 2026; then NEET PG 2018 to 2026).
// Only the subjects listed in RAW are loaded so far. To add a subject, add a block to RAW.
//
// Each topic is [name, count]. `count` is the number Marrow shows in brackets next to the topic.

// One entry per exam, INI-CET first and then NEET, each oldest first. `exam` is the exam name used in the tracker's Exams tab.
// `ref` is the PYQ reference written to the Log. Marrow gives the year only (no May/Nov session),
// so the reference has no session either.
export const PYQ_EXAMS = [
  { ref: "AIIMS 2017", year: 2017, exam: "INI-CET" },
  { ref: "AIIMS 2018", year: 2018, exam: "INI-CET" },
  { ref: "AIIMS 2019", year: 2019, exam: "INI-CET" },
  { ref: "INICET 2020", year: 2020, exam: "INI-CET" },
  { ref: "INICET 2021", year: 2021, exam: "INI-CET" },
  { ref: "INICET 2022", year: 2022, exam: "INI-CET" },
  { ref: "INICET 2023", year: 2023, exam: "INI-CET" },
  { ref: "INICET 2024", year: 2024, exam: "INI-CET" },
  { ref: "INICET 2025", year: 2025, exam: "INI-CET" },
  { ref: "INICET 2026", year: 2026, exam: "INI-CET" },
  { ref: "NEET PG 2018", year: 2018, exam: "NEET" },
  { ref: "NEET PG 2019", year: 2019, exam: "NEET" },
  { ref: "NEET PG 2020", year: 2020, exam: "NEET" },
  { ref: "NEET PG 2021", year: 2021, exam: "NEET" },
  { ref: "NEET PG 2022", year: 2022, exam: "NEET" },
  { ref: "NEET PG 2023", year: 2023, exam: "NEET" },
  { ref: "NEET PG 2024", year: 2024, exam: "NEET" },
  { ref: "NEET PG 2025", year: 2025, exam: "NEET" },
  { ref: "NEET PG 2026", year: 2026, exam: "NEET" },
];

// Marrow subject name -> the subject name this app uses (only where they differ).
export const SUBJECT_ALIASES = {
  Anaesthesia: "Anesthesia", "Community Medicine": "PSM", "Obstetrics & Gynaecology": "OBG",
  Paediatrics: "Pediatrics", Orthopaedics: "Orthopedics",
};

const RAW = {
  ENT: {
    "AIIMS 2017": [
      ["Acoustic Neuroma - Management", 5], ["Aspergillosis", 9], ["Basal Cell Carcinoma / Rodent Ulcer", 17],
      ["Congenital Syphilis", 11], ["Epistaxis", 13], ["Hearing Assessment / Audiology", 15], ["Laryngeal Papilloma", 2],
      ["Maxillary Sinus Carcinoma", 6], ["Pure Tone Audiometry / PTA", 5], ["Rhinosporidiosis", 3],
      ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8], ["Syphilis - Clinical Features", 23],
      ["Trauma Management & Damage Control Surgery / DCS", 27], ["Types of Glands", 11], ["Types of Joints", 16],
    ],
    "AIIMS 2018": [
      ["Basal Cell Carcinoma / Rodent Ulcer", 17], ["Benign Paroxysmal Positional Vertigo / BPPV", 2],
      ["Kartagener's Syndrome / Primary Ciliary Dyskinesia", 6], ["Lymph Nodes - Cervical", 5], ["Meniere's Disease - Management", 14],
      ["Nasopharyngeal Angiofibroma - Management", 6], ["Obstructive Sleep Apnea-Hypopnea Syndrome / OSAHS", 5],
      ["Otosclerosis - Management", 10], ["Otosclerosis - Pathophysiology & Clinical Features", 9], ["Parapharyngeal Abscess", 3],
      ["Skull Fractures", 11], ["Surgical Positions", 2], ["Trauma Management & Damage Control Surgery / DCS", 27],
      ["Trigeminal Nerve / 5th Cranial Nerve", 13], ["Types of Grafts", 4],
    ],
    "AIIMS 2019": [
      ["Larynx - Muscles & Nerve Supply", 16], ["Neuroblastoma", 15], ["Parotidectomy", 5],
    ],
    "INICET 2020": [
      ["Aspergillosis", 9], ["Asthma - Pathophysiology & Clinical Features", 9], ["Benign Paroxysmal Positional Vertigo / BPPV", 2],
      ["Brainstem & Cortical Evoked Response Audiometries / BERA & CERA", 2], ["CSOM - Complications", 2], ["Epistaxis", 13],
      ["Ethmoidal Air Cells", 3], ["Hearing Assessment / Audiology", 15],
      ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13], ["Impedance Audiometry", 6],
      ["Laryngeal Carcinoma - Management", 5], ["Laryngoscopy & Rhinoscopy", 4], ["Larynx - Cartilages, Membranes & Spaces", 18],
      ["Nasal Turbinates", 5], ["Optic Nerve / 2nd Cranial Nerve", 5], ["Otoacoustic Emissions / OAE", 2], ["Parotidectomy", 5],
      ["Pure Tone Audiometry / PTA", 5], ["Retractors", 5], ["Skull Fractures", 11], ["Surgical Positions", 2],
      ["Trauma Management & Damage Control Surgery / DCS", 27], ["Types of Glands", 11], ["Types of Joints", 16],
    ],
    "INICET 2021": [
      ["Acoustic Neuroma - Clinical Features", 8], ["Acoustic Neuroma - Management", 5], ["Adenoid Hypertrophy", 4], ["Aspergillosis", 9],
      ["Bone Tumors - Benign", 9], ["CSOM - Complications", 2], ["Ebstein-Barr Virus / EBV", 7],
      ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5], ["Hearing Aids and Cochlear Implant", 1], ["Herpes Zoster", 7],
      ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13], ["Kallmann's Syndrome", 4],
      ["Laryngeal Carcinoma - Management", 5], ["Nasal Polyps", 7], ["Nasal Cavity - Tumors", 3], ["Nasal Turbinates", 5],
      ["Nerve Injuries - Seddon's & Sunderland's Classification", 4], ["Nose - Anatomy", 12],
      ["Pneumococci / Streptococcus pneumoniae", 7], ["Schwannoma", 2],
      ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8], ["Sinusitis - Clinical Features", 9],
      ["Sinusitis - Management", 13], ["Skull Fractures", 11], ["Tonsillectomy", 3], ["Tonsils - Anatomy", 8],
      ["Trauma Management & Damage Control Surgery / DCS", 27], ["Tuberculosis - Pulmonary Manifestations", 7],
      ["Types of Glands", 11], ["Vagus Nerve / 10th Cranial Nerve", 3],
    ],
    "INICET 2022": [
      ["Aspergillosis", 9], ["Basal Cell Carcinoma / Rodent Ulcer", 17],
      ["Brainstem & Cortical Evoked Response Audiometries / BERA & CERA", 2], ["Carotid Artery & Branches", 12],
      ["Congenital Syphilis", 11], ["Ebstein-Barr Virus / EBV", 7], ["Facial Nerve / 7th Cranial Nerve & Bell's Palsy", 49],
      ["Foreign Body - Respiratory", 4], ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5], ["Herpes Zoster", 7],
      ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13], ["Impedance Audiometry", 6],
      ["Infections - Streptococci", 12], ["Kallmann's Syndrome", 4], ["Laryngeal Carcinoma - Staging & Clinical Features", 6],
      ["Laryngeal Papilloma", 2], ["Larynx - Muscles & Nerve Supply", 16], ["Mucociliary Clearance", 3],
      ["Nerve Injuries - Seddon's & Sunderland's Classification", 4], ["Neuroblastoma", 15],
      ["Nose & Paranasal sinuses - Physiology", 3], ["Otitis Media with Effusion / Glue Ear / Secretory Otitis Media", 8],
      ["Otoacoustic Emissions / OAE", 2], ["Pharyngeal Arches - Derivatives", 18], ["Pure Tone Audiometry / PTA", 5],
      ["Sinusitis - Management", 13], ["Squamous Cell Carcinoma / SCC", 17],
      ["Trauma Management & Damage Control Surgery / DCS", 27], ["Trigeminal Nerve / 5th Cranial Nerve", 13],
      ["Tympanic Membrane", 10], ["Tympanoplasty", 6], ["Types of Glands", 11],
    ],
    "INICET 2023": [
      ["Aspergillosis", 9], ["Facial Nerve / 7th Cranial Nerve & Bell's Palsy", 49],
      ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5], ["Obstructive Sleep Apnea-Hypopnea Syndrome / OSAHS", 5],
      ["Rhinosporidiosis", 3], ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8],
      ["Surgical Instruments - Forceps", 10], ["Trigeminal Nerve / 5th Cranial Nerve", 13],
    ],
    "INICET 2024": [
      ["Allergic Rhinitis", 4], ["Aspergillosis", 9], ["Carotid Artery & Branches", 12], ["Diphtheria - Clinical Features", 3],
      ["Eustachian Tube & Its Disorders", 14], ["Facial Nerve / 7th Cranial Nerve & Bell's Palsy", 49],
      ["Hearing Aids and Cochlear Implant", 1], ["Hearing Assessment / Audiology", 15], ["Nasal Bone Fractures", 6],
      ["Nasopharyngeal Angiofibroma - Clinical Features", 7], ["Nasopharyngeal Angiofibroma - Management", 6],
      ["Obstructive Sleep Apnea-Hypopnea Syndrome / OSAHS", 5],
      ["Otitis Media with Effusion / Glue Ear / Secretory Otitis Media", 8], ["Otoacoustic Emissions / OAE", 2],
      ["Otosclerosis - Management", 10], ["Pure Tone Audiometry / PTA", 5], ["Recurrent Laryngeal Nerve Palsy", 6],
      ["Schwannoma", 2], ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8],
      ["Trauma Management & Damage Control Surgery / DCS", 27], ["Trigeminal Nerve / 5th Cranial Nerve", 13],
      ["Tuberculosis - Pulmonary Manifestations", 7], ["Types of Joints", 16],
    ],
    "INICET 2025": [
      ["Aspergillosis", 9], ["Benign Paroxysmal Positional Vertigo / BPPV", 2], ["Cleft Lip & Cleft Palate", 13],
      ["CSOM - Complications", 2], ["Functional Endoscopic Sinus Surgery / FESS", 7],
      ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5], ["Hearing Aids and Cochlear Implant", 1], ["Horner's Syndrome", 7],
      ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13], ["Laryngeal Carcinoma - Management", 5],
      ["Larynx - Muscles & Nerve Supply", 16], ["Nasopharyngeal Angiofibroma - Clinical Features", 7],
      ["Pharyngeal Arches - Derivatives", 18], ["Physiology of Hearing", 10], ["Pneumococci / Streptococcus pneumoniae", 7],
      ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8], ["Stridor", 4],
      ["Trigeminal Nerve / 5th Cranial Nerve", 13], ["Types of Grafts", 4], ["Vagus Nerve / 10th Cranial Nerve", 3],
    ],
    "INICET 2026": [
      ["Cleft Lip & Cleft Palate", 13], ["Diphtheria - Clinical Features", 3], ["Eustachian Tube & Its Disorders", 14],
      ["Foreign Body - Respiratory", 4], ["Larynx - Muscles & Nerve Supply", 16], ["Nasal Polyps", 7],
      ["Nerve Injuries - Seddon's & Sunderland's Classification", 4], ["Pharynx - Anatomy", 21],
      ["Pneumococci / Streptococcus pneumoniae", 7],
      ["Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing", 8],
      ["Trauma Management & Damage Control Surgery / DCS", 27],
    ],
    "NEET PG 2018": [
      ["Acute Tonsillitis", 4], ["Aspergillosis", 9], ["Blowout Fracture", 7], ["External Ear - Nerve Supply", 6],
      ["Hearing Aids and Cochlear Implant", 1], ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13],
      ["Keloid & Hypertrophic Scar", 6], ["Laryngeal Carcinoma - Management", 5], ["Myringotomy", 1], ["Nasal Bone Fractures", 6],
      ["Pharyngeal Arches - Derivatives", 18], ["Retractors", 5], ["Tonsils - Anatomy", 8], ["Types of Grafts", 4], ["Types of Joints", 16],
    ],
    "NEET PG 2019": [
      ["Asthma - Pathophysiology & Clinical Features", 9], ["Blowout Fracture", 7], ["Diphtheria - Management", 5], ["Epistaxis", 13],
      ["Frey's Syndrome & Bogard Syndrome", 5], ["Herpes Zoster", 7], ["Horner's Syndrome", 7], ["Laryngeal Papilloma", 2],
      ["Laryngomalacia", 3], ["Nasal Polyps", 7], ["Pharyngeal Arches - Derivatives", 18], ["Stridor", 4], ["Subglottic Stenosis", 1],
      ["Trigeminal Nerve / 5th Cranial Nerve", 13], ["Tubercular Otitis Media", 1], ["Types of Joints", 16],
    ],
    "NEET PG 2020": [
      ["Aspergillosis", 9], ["Atrophic Rhinitis", 9], ["Diphtheria - Management", 5], ["Ear - Embryology", 9],
      ["External Ear - Nerve Supply", 6], ["Facial Nerve / 7th Cranial Nerve & Bell's Palsy", 49],
      ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13], ["Lupus Vulgaris", 4], ["Meatoplasty", 2],
      ["Pharyngeal Arches - Derivatives", 18], ["Quinsy / Peritonsillar Abscess", 4], ["Rhinitis", 5], ["Schwannoma", 2],
      ["Tubercular Otitis Media", 1], ["Types of Grafts", 4], ["Types of Joints", 16],
    ],
    "NEET PG 2021": [
      ["Atrophic Rhinitis", 9], ["CSOM - Complications", 2], ["Epistaxis", 13], ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5],
      ["Recurrent Laryngeal Nerve Palsy", 6], ["Subglottic Stenosis", 1], ["Tonsillectomy", 3], ["Vocal Cord Palsy", 9],
    ],
    "NEET PG 2022": [
      ["Aspergillosis", 9], ["Basal Cell Carcinoma / Rodent Ulcer", 17], ["Facial Nerve / 7th Cranial Nerve & Bell's Palsy", 49],
      ["Foreign Body - Respiratory", 4], ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13],
      ["Inner Ear - Anatomy", 15], ["Middle Ear - Ossicles", 8], ["Nasal Polyps", 7], ["Nasopharyngeal Angiofibroma - Clinical Features", 7],
      ["Nerve Injuries - Seddon's & Sunderland's Classification", 4], ["Otitis Media with Effusion / Glue Ear / Secretory Otitis Media", 8],
      ["Parotid Abscess", 3], ["Physiology of Hearing", 10], ["Trauma Management & Damage Control Surgery / DCS", 27],
      ["Trigeminal Nerve / 5th Cranial Nerve", 13],
    ],
    "NEET PG 2023": [
      ["Acute Tonsillitis", 4], ["Keloid & Hypertrophic Scar", 6], ["Laryngeal Carcinoma - Management", 5], ["Nose - Anatomy", 12],
      ["Parotid Abscess", 3], ["Pharyngeal Arches - Derivatives", 18], ["Pharynx - Anatomy", 21], ["Syphilis - Clinical Features", 23],
      ["Tonsils - Anatomy", 8],
    ],
    "NEET PG 2024": [
      ["Cleft Lip & Cleft Palate", 13], ["Diphtheria - Clinical Features", 3], ["External Ear - Nerve Supply", 6],
      ["Foreign Body - Respiratory", 4], ["Glossopharyngeal Nerve / 9th Cranial Nerve", 5], ["Hearing Aids and Cochlear Implant", 1],
      ["Herpes Zoster", 7], ["Horner's Syndrome", 7], ["Human Papilloma Virus / HPV - Pathophysiology and Clinical Features", 13],
      ["Inner Ear - Anatomy", 15], ["Kartagener's Syndrome / Primary Ciliary Dyskinesia", 6], ["Laryngeal Carcinoma - Management", 5],
      ["Larynx - Cartilages, Membranes & Spaces", 18], ["Nasopharyngeal Angiofibroma - Management", 6], ["Pure Tone Audiometry / PTA", 5],
      ["Sinusitis - Clinical Features", 9], ["Subglottic Stenosis", 1], ["Syphilis - Clinical Features", 23],
      ["Vagus Nerve / 10th Cranial Nerve", 3],
    ],
    "NEET PG 2025": [
      ["Aspergillosis", 9], ["Carotid / Glomus Tumor", 13], ["Cricothyrotomy / Mini - Tracheostomy / Laryngotomy", 3], ["Epistaxis", 13],
      ["Infections - Streptococci", 12], ["Laryngeal Carcinoma - Management", 5], ["Nasal Bone Fractures", 6],
      ["Nasopharyngeal Angiofibroma - Clinical Features", 7], ["Nasopharyngeal Angiofibroma - Management", 6],
      ["Pure Tone Audiometry / PTA", 5], ["Schwannoma", 2], ["Squamous Cell Carcinoma / SCC", 17], ["Surgical Instruments - Forceps", 10],
      ["Tubotympanic CSOM", 5], ["Vagus Nerve / 10th Cranial Nerve", 3],
    ],
    "NEET PG 2026": [
      ["Bone Tumors - Benign", 9], ["Diphtheria - Clinical Features", 3], ["Larynx - Muscles & Nerve Supply", 16],
      ["Nasopharyngeal Angiofibroma - Clinical Features", 7],
    ],
  },
};

// Suggested section for each topic, using the four ENT sections in the sheet. "" means "not obvious,
// pick one yourself". If the topic already exists in the user's sheet, the app uses that section instead.
const E = "Ear", N = "Nose and sinuses", T = "Throat and larynx", H = "Head and neck tumours";
export const SECTION_HINTS = {
  ENT: {
    "Acoustic Neuroma - Clinical Features": E, "Acoustic Neuroma - Management": E, "Adenoid Hypertrophy": T, "Allergic Rhinitis": N,
    "Basal Cell Carcinoma / Rodent Ulcer": H, "Benign Paroxysmal Positional Vertigo / BPPV": E,
    "Brainstem & Cortical Evoked Response Audiometries / BERA & CERA": E, "CSOM - Complications": E,
    "Diphtheria - Clinical Features": T, "Epistaxis": N, "Ethmoidal Air Cells": N, "Eustachian Tube & Its Disorders": E,
    "Facial Nerve / 7th Cranial Nerve & Bell's Palsy": E, "Foreign Body - Respiratory": T, "Functional Endoscopic Sinus Surgery / FESS": N,
    "Hearing Aids and Cochlear Implant": E, "Hearing Assessment / Audiology": E, "Impedance Audiometry": E,
    "Kartagener's Syndrome / Primary Ciliary Dyskinesia": N, "Laryngeal Carcinoma - Management": H,
    "Laryngeal Carcinoma - Staging & Clinical Features": H, "Laryngeal Papilloma": T, "Laryngoscopy & Rhinoscopy": T,
    "Larynx - Cartilages, Membranes & Spaces": T, "Larynx - Muscles & Nerve Supply": T, "Lymph Nodes - Cervical": H,
    "Maxillary Sinus Carcinoma": H, "Meniere's Disease - Management": E, "Mucociliary Clearance": N, "Nasal Bone Fractures": N,
    "Nasal Cavity - Tumors": H, "Nasal Polyps": N, "Nasal Turbinates": N, "Nasopharyngeal Angiofibroma - Clinical Features": H,
    "Nasopharyngeal Angiofibroma - Management": H, "Nose - Anatomy": N, "Nose & Paranasal sinuses - Physiology": N,
    "Obstructive Sleep Apnea-Hypopnea Syndrome / OSAHS": T, "Otitis Media with Effusion / Glue Ear / Secretory Otitis Media": E,
    "Otoacoustic Emissions / OAE": E, "Otosclerosis - Management": E, "Otosclerosis - Pathophysiology & Clinical Features": E,
    "Parapharyngeal Abscess": T, "Parotidectomy": H, "Pharynx - Anatomy": T, "Physiology of Hearing": E, "Pure Tone Audiometry / PTA": E,
    "Recurrent Laryngeal Nerve Palsy": T, "Rhinosporidiosis": N,
    "Sensorineural Hearing Loss / SNHL / Cochlear & Retrocochlear Hearing": E, "Sinusitis - Clinical Features": N,
    "Sinusitis - Management": N, "Squamous Cell Carcinoma / SCC": H, "Stridor": T, "Tonsillectomy": T, "Tonsils - Anatomy": T,
    "Tympanic Membrane": E, "Tympanoplasty": E,
    // from the NEET PG lists
    "Acute Tonsillitis": T, "Atrophic Rhinitis": N, "Carotid / Glomus Tumor": H, "Cricothyrotomy / Mini - Tracheostomy / Laryngotomy": T,
    "Diphtheria - Management": T, "Ear - Embryology": E, "External Ear - Nerve Supply": E, "Inner Ear - Anatomy": E,
    "Laryngomalacia": T, "Meatoplasty": E, "Middle Ear - Ossicles": E, "Myringotomy": E, "Quinsy / Peritonsillar Abscess": T,
    "Rhinitis": N, "Subglottic Stenosis": T, "Tubercular Otitis Media": E, "Tubotympanic CSOM": E, "Vocal Cord Palsy": T,
  },
};

// Builds what the app needs: the exam list, and per subject a list of topics with the exams they were asked in.
// Each topic: { t: name, n: Marrow count, sec: suggested section ("" if unsure), e: [index into exams, oldest first] }.
export function buildPyq() {
  const subjects = {};
  for (const [subject, byExam] of Object.entries(RAW)) {
    const by = new Map();
    PYQ_EXAMS.forEach((ex, i) => {
      for (const [t, n] of byExam[ex.ref] || []) {
        if (!by.has(t)) by.set(t, { t, n, sec: (SECTION_HINTS[subject] || {})[t] || "", e: [] });
        by.get(t).e.push(i);
      }
    });
    subjects[subject] = [...by.values()].sort((a, b) => a.t.localeCompare(b.t));
  }
  return { exams: PYQ_EXAMS, subjects };
}

export const PYQ_RAW = RAW;

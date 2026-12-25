// Official texts of the four Labour Codes on the Ministry of Labour & Employment
// site (listed at labour.gov.in > Labour Codes). labour.gov.in was rebuilt in
// 2026: every old /sites/default/files/... PDF now returns 404, and any other
// old path (e.g. /gratuity, /code-wages-2019) returns an empty page with a 200
// status. Checked 21 Dec 2026. Assessment rules link here so the next move is a
// one-line change.
export const LABOUR_CODE_TEXT = {
  WAGES: 'https://www.labour.gov.in/static/uploads/2025/06/c328da14bbb15fc4ad571dc33e7a4ab3.pdf',
  INDUSTRIAL_RELATIONS: 'https://www.labour.gov.in/static/uploads/2025/07/682a44b5426bff2c1f4943ee1b2fd566.pdf',
  SOCIAL_SECURITY: 'https://www.labour.gov.in/static/uploads/2025/07/b0620548445580767b5c0d18c95c26f7.pdf',
  OSH: 'https://www.labour.gov.in/static/uploads/2025/07/e0971b414d2951d58dd958ecec9c8c09.pdf',
} as const

# Volunteer service certificates
Install pdfkit@0.21.0 in backend with npm install --save-exact pdfkit@0.21.0.
My Hours downloads a one-page A4 PDF for the active volunteer session via GET /api/portal/certificate.pdf.
Positive recorded time through the current Beirut day counts, including manual records. Days count once. Attendance filters do not affect certificates.
Each download uses current records. Older copies cannot be revoked. This is an unsigned summary without a public verification service.
The bundled DejaVu Sans font is used for names. See utils/certificateFont-LICENSE.txt.

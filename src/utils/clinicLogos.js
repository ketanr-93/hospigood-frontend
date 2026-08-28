import hospigoodLogo from '../assets/hospigood-logo.png';
import hospigoodMark from '../assets/hospigood-mark.png';
import sunriseClinicLogo from '../assets/sunrise-clinic-logo.png';
import sunriseClinicMark from '../assets/sunrise-clinic-mark.png';

// Per-clinic branding — only Sunrise Clinic (HG001) has its own logo asset for now. Any other
// clinic code falls back to the generic HospiGood logo until its own logo is added here.
// "Logo" = full lockup (icon + wordmark), for large brand panels. "Mark" = icon-only crop, for
// small UI like the sidebar badge where a full wordmark wouldn't be legible.
const CLINIC_LOGOS = {
  HG001: { logo: sunriseClinicLogo, mark: sunriseClinicMark },
};

export function getClinicLogo(clinicCode) {
  return CLINIC_LOGOS[clinicCode]?.logo ?? hospigoodLogo;
}

export function getClinicMark(clinicCode) {
  return CLINIC_LOGOS[clinicCode]?.mark ?? hospigoodMark;
}

export { hospigoodLogo, hospigoodMark };

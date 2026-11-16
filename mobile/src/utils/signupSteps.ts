// Rules for the three-step student sign-up. Pure (no React Native imports) so it can be unit-tested.
export const STEPS = ["Personal", "Security", "Academic"] as const;

export interface SignupForm {
  firstName: string; lastName: string; email: string;
  password: string; confirm: string;
  course: string; yearLevel: string; agreed: boolean;
  /** Roadmap ids the student wants to focus on (optional). */
  interests: string[];
}
export const EMPTY_SIGNUP: SignupForm = { firstName: "", lastName: "", email: "", password: "", confirm: "", course: "", yearLevel: "", agreed: false, interests: [] };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the message to show when this step is not complete, or null when the student can continue. */
export function validateStep(step: number, f: SignupForm, isEligible: (course: string) => boolean): string | null {
  if (step === 0) {
    if (!f.firstName.trim() || !f.lastName.trim()) return "Enter your first and last name.";
    if (!EMAIL.test(f.email.trim())) return "Enter a valid email address.";
  }
  if (step === 1) {
    if (f.password.length < 8) return "Password must be at least 8 characters.";
    if (f.password !== f.confirm) return "Passwords do not match.";
  }
  if (step === 2) {
    if (!f.course) return "Select your course.";
    if (!isEligible(f.course)) return "SkillLink currently supports IT-related programs only.";
    if (!f.yearLevel) return "Select your year level.";
    if (!f.agreed) return "Please accept the terms to continue.";
  }
  return null;
}

/** First step that is not valid (0-2), or null when the whole form is fine. Used before submitting. */
export function firstInvalidStep(f: SignupForm, isEligible: (course: string) => boolean): number | null {
  for (let s = 0; s < STEPS.length; s++) if (validateStep(s, f, isEligible)) return s;
  return null;
}

export const toggleInterest = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** When the server rejects the form, jump back to the step the message is about. */
export function stepForError(message: string): number {
  if (/e-?mail/i.test(message) || /name/i.test(message)) return 0;
  if (/password/i.test(message)) return 1;
  return 2;
}

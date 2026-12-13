export const PASSWORD_MIN_LENGTH = 12;
export const RECOMMENDED_GENERATED_PASSWORD_LENGTH = 20;

export interface PasswordRequirement {
  id: 'minLength' | 'uppercase' | 'lowercase' | 'number' | 'symbol' | 'noWeakPatterns';
  label: string;
  met: boolean;
}

export interface PasswordContext {
  email?: string | null;
  fullName?: string | null;
}

export interface PasswordStrengthEvaluation {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  isCompliant: boolean;
  failedRules: string[];
  requirements: PasswordRequirement[];
}

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const DIGIT_CHARS = '0123456789';
const SYMBOL_CHARS = '!@#$%^&*()-_=+[]{}:;,.?';
const ALL_PASSWORD_CHARS = UPPERCASE_CHARS + LOWERCASE_CHARS + DIGIT_CHARS + SYMBOL_CHARS;

const COMMON_WEAK_TOKENS = [
  'password',
  'passw0rd',
  'qwerty',
  '123456',
  '12345678',
  'letmein',
  'welcome',
  'admin123',
  'administrator',
  'brielle',
  'juicipress',
  'superadmin',
  'changeme',
  'default',
  'iloveu',
] as const;

function hasSequentialRun(value: string, runLength = 4): boolean {
  const lower = value.toLowerCase();
  if (lower.length < runLength) return false;
  let asc = 1;
  let desc = 1;
  for (let i = 1; i < lower.length; i += 1) {
    const prev = lower.charCodeAt(i - 1);
    const curr = lower.charCodeAt(i);
    const isAlphaNum =
      (curr >= 48 && curr <= 57) || (curr >= 97 && curr <= 122);
    const prevAlphaNum =
      (prev >= 48 && prev <= 57) || (prev >= 97 && prev <= 122);
    if (isAlphaNum && prevAlphaNum && curr === prev + 1) {
      asc += 1;
      desc = 1;
    } else if (isAlphaNum && prevAlphaNum && curr === prev - 1) {
      desc += 1;
      asc = 1;
    } else {
      asc = 1;
      desc = 1;
    }
    if (asc >= runLength || desc >= runLength) return true;
  }
  return false;
}

function containsPersonalToken(lowerPassword: string, context?: PasswordContext): boolean {
  const tokens: string[] = [];
  const email = (context?.email ?? '').trim().toLowerCase();
  if (email.includes('@')) {
    const [localPart, domainPart] = email.split('@');
    if (localPart && localPart.length >= 3) {
      tokens.push(...localPart.split(/[._+-]/).filter((part) => part.length >= 3));
    }
    if (domainPart) {
      const domainLabel = domainPart.split('.')[0];
      if (domainLabel && domainLabel.length >= 4 && !['gmail', 'yahoo', 'outlook', 'hotmail', 'icloud'].includes(domainLabel)) {
        tokens.push(domainLabel);
      }
    }
  }
  const fullName = (context?.fullName ?? '').trim().toLowerCase();
  if (fullName) {
    tokens.push(...fullName.split(/\s+/).filter((part) => part.length >= 3));
  }
  return tokens.some((token) => lowerPassword.includes(token));
}

function hasWeakPattern(password: string, context?: PasswordContext): boolean {
  if (!password) return false;
  if (!password.trim()) return true;
  const lower = password.toLowerCase();
  if (COMMON_WEAK_TOKENS.some((token) => lower.includes(token))) return true;
  if (/(.)\1{3,}/.test(password)) return true;
  if (hasSequentialRun(password, 4)) return true;
  if (containsPersonalToken(lower, context)) return true;
  return false;
}

/**
 * Evaluates password strength and compliance for customer and administrator accounts.
 */
export function evaluatePasswordStrength(
  password: string,
  context?: PasswordContext
): PasswordStrengthEvaluation {
  const minLength = password.length >= PASSWORD_MIN_LENGTH;
  const uppercase = /[A-Z]/.test(password);
  const lowercase = /[a-z]/.test(password);
  const number = /[0-9]/.test(password);
  const symbol = /[^A-Za-z0-9]/.test(password);
  const noWeakPatterns = password.length > 0 && !hasWeakPattern(password, context);

  const requirements: PasswordRequirement[] = [
    { id: 'minLength', label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: minLength },
    { id: 'uppercase', label: 'One uppercase letter (A-Z)', met: uppercase },
    { id: 'lowercase', label: 'One lowercase letter (a-z)', met: lowercase },
    { id: 'number', label: 'One number (0-9)', met: number },
    { id: 'symbol', label: 'One special symbol (!@#$...)', met: symbol },
    { id: 'noWeakPatterns', label: 'Avoid common, sequential, or personal words', met: noWeakPatterns },
  ];

  const failedRules = requirements.filter((req) => !req.met).map((req) => req.label);
  const isCompliant = failedRules.length === 0;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (!password) {
    score = 0;
  } else if (!isCompliant) {
    const metCount = requirements.filter((req) => req.met).length;
    if (metCount <= 2) score = 0;
    else if (metCount <= 4) score = 1;
    else score = 2;
  } else if (password.length >= 16) {
    score = 4;
  } else {
    score = 3;
  }

  const labelMap: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthEvaluation['label']> = {
    0: 'Very Weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  return {
    score,
    label: labelMap[score],
    isCompliant,
    failedRules,
    requirements,
  };
}

function secureRandomIndex(maxExclusive: number): number {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Cryptographic random generator is unavailable.');
  }
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    cryptoApi.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % maxExclusive;
  }
}

function pickRandomChar(alphabet: string): string {
  return alphabet[secureRandomIndex(alphabet.length)];
}

/**
 * Generates a high-entropy password using rejection-sampled CSPRNG randomness.
 */
export function generateStrongPassword(length = RECOMMENDED_GENERATED_PASSWORD_LENGTH): string {
  const safeLength = Math.max(PASSWORD_MIN_LENGTH, Math.min(64, Math.floor(length)));

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const chars: string[] = [
      pickRandomChar(UPPERCASE_CHARS),
      pickRandomChar(UPPERCASE_CHARS),
      pickRandomChar(LOWERCASE_CHARS),
      pickRandomChar(LOWERCASE_CHARS),
      pickRandomChar(DIGIT_CHARS),
      pickRandomChar(DIGIT_CHARS),
      pickRandomChar(SYMBOL_CHARS),
      pickRandomChar(SYMBOL_CHARS),
    ];

    while (chars.length < safeLength) {
      chars.push(pickRandomChar(ALL_PASSWORD_CHARS));
    }

    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = secureRandomIndex(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    const candidate = chars.join('');
    if (evaluatePasswordStrength(candidate).isCompliant) {
      return candidate;
    }
  }

  throw new Error('Unable to generate compliant strong password.');
}

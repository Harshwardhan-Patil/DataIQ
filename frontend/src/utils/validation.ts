import { FILE_UPLOAD_CONFIG } from './constants';

// Email validation
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Password validation
export const isValidPassword = (password: string): boolean => {
  // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  return passwordRegex.test(password);
};

// File validation
export const validateFile = (file: File): { valid: boolean; error?: string } => {
  // Check file size
  if (file.size > FILE_UPLOAD_CONFIG.MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed size of ${FILE_UPLOAD_CONFIG.MAX_FILE_SIZE / (1024 * 1024)}MB`,
    };
  }

  // Check file type
  const acceptedTypes = Object.keys(FILE_UPLOAD_CONFIG.ACCEPTED_FILE_TYPES) as Array<keyof typeof FILE_UPLOAD_CONFIG.ACCEPTED_FILE_TYPES>;
  const fileExtension = `.${file.name.split('.').pop()?.toLowerCase()}`;
  
  const isValidType = acceptedTypes.some((type) => {
    const extensions = FILE_UPLOAD_CONFIG.ACCEPTED_FILE_TYPES[type];
    return extensions.includes(fileExtension as any) || file.type === type;
  });

  if (!isValidType) {
    return {
      valid: false,
      error: 'File type not supported. Please upload CSV, Excel, or PDF files.',
    };
  }

  return { valid: true };
};

// Validate multiple files
export const validateFiles = (files: File[]): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  files.forEach((file, index) => {
    const validation = validateFile(file);
    if (!validation.valid && validation.error) {
      errors.push(`File ${index + 1} (${file.name}): ${validation.error}`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
};

// Username validation
export const isValidUsername = (username: string): boolean => {
  // 3-20 characters, alphanumeric and underscores only
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  return usernameRegex.test(username);
};

// Project name validation
export const isValidProjectName = (name: string): boolean => {
  return name.trim().length >= 3 && name.trim().length <= 100;
};

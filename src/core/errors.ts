export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'USERNAME_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_CURRENT_PASSWORD'
  | 'USER_NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'INVALID_DAY'
  | 'DAY_NOT_FOUND'
  | 'INVALID_EXERCISE'
  | 'EXERCISE_NOT_FOUND'
  | 'INVALID_HABIT'
  | 'HABIT_NOT_FOUND'
  | 'COOLDOWN_ACTIVE'
  | 'INVALID_SECTION'
  | 'SECTION_NOT_FOUND'
  | 'INVALID_ITEM'
  | 'ITEM_NOT_FOUND';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly statusCode: number;

  constructor(code: AppErrorCode, message: string, statusCode = 400) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

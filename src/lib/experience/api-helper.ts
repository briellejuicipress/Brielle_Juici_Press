import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-auth';
import { ExperienceError } from './server';

export function experienceApiError(error: unknown): NextResponse {
  if (error instanceof ExperienceError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
  return handleApiError(error);
}

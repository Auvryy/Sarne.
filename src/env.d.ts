/// <reference path="../.astro/types.d.ts" />
import type { SessionInfo } from './lib/server/auth';

declare global {
  namespace App {
    interface Locals {
      session: SessionInfo | null;
    }
  }
}

export {};

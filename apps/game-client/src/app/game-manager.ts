interface ScreenIdentity {
  user: string;
  ready: boolean;
  key: string;
}

/** Owns the mounted authenticated screen only. Session requests and route choice
 * belong to main.ts. Clearing identity before disposal makes repeated cleanup safe. */
export class GameManager {
  private identity?: ScreenIdentity;
  private dispose?: () => void;

  get active(): boolean {
    return this.dispose !== undefined;
  }

  matches(next: ScreenIdentity): boolean {
    return (
      this.active &&
      this.identity?.user === next.user &&
      this.identity.ready === next.ready &&
      this.identity.key === next.key
    );
  }

  wasCreating(user: string): boolean {
    return this.identity?.user === user && !this.identity.ready;
  }

  mount(identity: ScreenIdentity, create: () => () => void): void {
    if (this.matches(identity)) return;
    this.clear();
    const dispose = create();
    this.identity = identity;
    this.dispose = dispose;
  }

  clear(): void {
    const dispose = this.dispose;
    this.dispose = undefined;
    this.identity = undefined;
    dispose?.();
  }
}

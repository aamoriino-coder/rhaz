// Reading uses the plain application background. No room photographs or video are loaded.
export class ReadingRoom {
  constructor() { this.settings = { enabled: false, video: false, motion: false }; }
  get active() { return false; }
  resize() {}
  syncVideo() {}
  renderHands() {}
}

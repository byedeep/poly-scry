export class PolymarketSportsError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnknownSportError extends PolymarketSportsError {
  constructor(
    message: string,
    public readonly sportName: string,
    public readonly availableSports: string[],
  ) {
    super(message);
  }
}

export class FetchError extends PolymarketSportsError {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly url: string,
  ) {
    super(message);
  }
}

export class ParseError extends PolymarketSportsError {
  constructor(
    message: string,
    public readonly field: string,
    public readonly marketId: string,
    public readonly raw: string,
  ) {
    super(message);
  }
}

export class TimeoutError extends PolymarketSportsError {
  constructor(
    message: string,
    public readonly url: string,
    public readonly timeoutMs: number,
  ) {
    super(message);
  }
}

export declare function warnHostIncompatibleOnce(feature: string, detail?: unknown): void;
export declare function resetHostCompatWarningsForTest(): void;
export declare function missingHostServices(ctx: {
    get?(name: string): unknown;
}, names: string[]): string[];

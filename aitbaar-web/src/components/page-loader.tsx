import { Brand } from "./ui";

export function PageLoader() {
  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <div className="relative">
        <div className="flex flex-col items-center gap-4">
          <Brand />
          <div className="text-center">
            <div className="mb-2 text-sm font-medium text-muted-foreground">
              Loading...
            </div>
            {/* Wave Animation */}
            <div className="flex items-center justify-center gap-1">
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "0ms" }}
              />
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "150ms" }}
              />
              <div
                className="h-2 w-2 rounded-full bg-brand animate-wave"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        </div>

        {/* Circular wave effect */}
        <div className="absolute -inset-16 -z-10">
          <div className="absolute inset-0 animate-ping rounded-full bg-brand/5" />
          <div
            className="absolute inset-0 animate-ping rounded-full bg-brand/10"
            style={{ animationDelay: "0.5s" }}
          />
        </div>
      </div>
    </div>
  );
}

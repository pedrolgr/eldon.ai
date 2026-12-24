const paths = {
  hash: "M9.500 4 7.500 20M16.500 4l-2 16M4.500 9h16M3.500 15h16",
  speaker: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11",
  mic: "M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3",
  micOff: "M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M4 3.500l16 17",
  headphones: "M4 15v-2a8 8 0 0 1 16 0v2M4 15.500a1.500 1.500 0 0 1 3 0v3a1.500 1.500 0 0 1-3 0ZM17 15.500a1.500 1.500 0 0 1 3 0v3a1.500 1.500 0 0 1-3 0Z",
  camera: "M3.500 7.500h11v9h-11ZM14.500 11l6-3v8l-6-3",
  screen: "M3.500 5h17v11h-17ZM8.500 20h7M12 13V8.500M9.800 10.500 12 8.300l2.200 2.200",
  hangUp: "M3.500 14.500c-.5-5 4-7.500 8.500-7.500s9 2.500 8.500 7.500l-4.500-.8v-2.500c-2.500-.9-5.500-.9-8 0v2.500Z",
  chevron: "M6.500 9.500 12 15l5.500-5.500",
  plus: "M12 5v14M5 12h14",
} as const;

export function DiscordIcon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "hangUp" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

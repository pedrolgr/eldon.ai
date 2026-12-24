const paths = {
  voice: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11",
  play: "M8 5.500v13l10.500-6.500L8 5.500Z",
  pause: "M8 5.500v13M16 5.500v13",
  refresh: "M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15",
  back: "M19 12H5M11 6l-6 6 6 6",
  text: "M9.500 4.500l-2 15M16.500 4.500l-2 15M4.500 9h15.500M4 15h15.500",
  close: "M6.500 6.500l11 11M17.500 6.500l-11 11",
  chevron: "M6.500 9.500 12 15l5.500-5.500",
} as const;

interface IconProps {
  name: keyof typeof paths;
  size?: number;
}

export function Icon({ name, size = 20 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

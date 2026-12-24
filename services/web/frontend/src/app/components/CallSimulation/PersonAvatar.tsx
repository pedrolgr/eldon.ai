interface PersonAvatarProps {
  person: number;
  talking?: boolean;
}

/** Profile pictures of the three people in the simulated call: a jaguar, a capybara and a toucan. */
export function PersonAvatar({ person, talking }: PersonAvatarProps) {
  return (
    <svg className={`person-avatar ${talking ? "is-talking" : ""}`} viewBox="0 0 100 100">
      {person === 0 ? <Jaguar /> : person === 1 ? <Capybara /> : <Toucan />}
    </svg>
  );
}

function Jaguar() {
  return (
    <>
      <rect width="100" height="100" fill="#7a5bb5" />
      <path d="M14 104c2-20 16-28 36-28s34 8 36 28Z" fill="#e9a13b" />
      <circle cx="26" cy="30" r="12" fill="#e9a13b" />
      <circle cx="74" cy="30" r="12" fill="#e9a13b" />
      <circle cx="26" cy="31" r="6" fill="#3a2418" />
      <circle cx="74" cy="31" r="6" fill="#3a2418" />
      <rect x="19" y="24" width="62" height="58" rx="29" fill="#f2b04a" />
      <g fill="#9c5a1e">
        <rect x="47" y="28" width="6" height="11" rx="3" />
        <rect x="35" y="30" width="6" height="8" rx="3" />
        <rect x="59" y="30" width="6" height="8" rx="3" />
        <circle cx="26" cy="57" r="3" />
        <circle cx="28" cy="66" r="2.500" />
        <circle cx="74" cy="57" r="3" />
        <circle cx="72" cy="66" r="2.500" />
      </g>
      <ellipse cx="50" cy="66" rx="17" ry="13" fill="#fff1d6" />
      <g className="avatar-eyes" fill="#2a1a12">
        <circle cx="38" cy="50" r="4.500" />
        <circle cx="62" cy="50" r="4.500" />
      </g>
      <path d="M44 57h12l-6 7Z" fill="#3a2418" />
      <ellipse className="avatar-mouth" cx="50" cy="71" rx="6" ry="5" fill="#8c2f39" />
    </>
  );
}

function Capybara() {
  return (
    <>
      <rect width="100" height="100" fill="#4c9a94" />
      <path d="M12 104c0-24 16-34 38-34s38 10 38 34Z" fill="#8a5a36" />
      <circle cx="29" cy="35" r="7" fill="#7a4e2e" />
      <circle cx="71" cy="35" r="7" fill="#7a4e2e" />
      <rect x="24" y="28" width="52" height="58" rx="24" fill="#a87143" />
      <rect x="28" y="54" width="44" height="31" rx="15" fill="#86542f" />
      <ellipse cx="42" cy="62" rx="3" ry="4" fill="#3b2313" />
      <ellipse cx="58" cy="62" rx="3" ry="4" fill="#3b2313" />
      <g className="avatar-eyes" fill="#2c1a0f">
        <rect x="32" y="45" width="10" height="4.500" rx="2.200" />
        <rect x="58" y="45" width="10" height="4.500" rx="2.200" />
      </g>
      <ellipse className="avatar-mouth" cx="50" cy="75" rx="7" ry="4.500" fill="#4a2413" />
      <circle cx="50" cy="20" r="10" fill="#f58f29" />
      <path d="M50 11c2-6 8-7 12-5-2 5-7 7-12 5Z" fill="#cfe07a" />
    </>
  );
}

function Toucan() {
  return (
    <>
      <rect width="100" height="100" fill="#4467a8" />
      <path d="M6 104c0-30 14-42 34-42s32 14 32 42Z" fill="#171b26" />
      <circle cx="40" cy="46" r="27" fill="#171b26" />
      <path d="M22 58c0-12 9-19 21-19s19 8 19 19-8 24-20 24-20-12-20-24Z" fill="#fbf6e6" />
      <path className="avatar-beak" d="M54 55c14-1 26 1 32 8-10 4-22 5-32 2Z" fill="#d9702b" />
      <path d="M52 36c22-8 42 2 43 27-8-6-22-8-41-7-5-5-6-14-2-20Z" fill="#ffb02e" />
      <path d="M86 43c6 5 9 12 9 20-4-3-8-4.500-12-5.500 3-4 4-9 3-14.500Z" fill="#171b26" />
      <g className="avatar-eyes">
        <circle cx="43" cy="44" r="8" fill="#59b7e8" />
        <circle cx="43" cy="44" r="4.500" fill="#0d1018" />
      </g>
    </>
  );
}

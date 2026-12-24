export type Locale = "pt-BR" | "en";

interface DemoLine {
  /** Index in `demo.people`. */
  who: number;
  text: string;
  offensive?: string;
}

interface StreamPhrase {
  text: string;
  /** Why it was flagged. Absent when the sentence is fine. */
  flag?: string;
}

const pt = {
  common: {
    login: "Entrar com Discord",
    logout: "Sair",
    invite: "Convidar o Eldon",
    home: "Início",
    language: "Idioma",
    mainNav: "Principal",
    brandHome: "Eldon, página inicial",
  },
  home: {
    title: "Tem criança na call.\nTem alguém de vigia.",
    subtitle:
      "O Eldon é um projeto de código aberto para a segurança de crianças e a moderação de voz no Discord. Ele ouve a call e separa, com o áudio, o que é impróprio para menores de 18 anos.",
    guide: "Aprenda a usar no GitHub",
    demo: {
      description:
        "Simulação: Lia, Téo e Rafa conversam em um canal de voz do Discord com o Eldon.AI na chamada. Rafa ofende alguém. Fora do Discord, o Eldon transcreve o trecho, avalia e registra a ofensa no painel, com o motivo e o áudio.",
      note: "Simulação com pessoas fictícias",
      pause: "Pausar simulação",
      play: "Retomar simulação",
      server: "Taverna do Dragão",
      channel: "Resenha",
      textGroup: "Canais de texto",
      voiceGroup: "Canais de voz",
      textChannels: ["geral", "memes", "procura-time"],
      connected: "Voz conectada",
      people: ["Lia", "Téo", "Rafa"],
      lines: [
        { who: 0, text: "Bora mais uma? Eu puxo o time." },
        { who: 1, text: "Calma, vou pegar água e já volto." },
        { who: 2, text: "Cala a boca, seu otário, sai do servidor.", offensive: "otário" },
        { who: 0, text: "Ei, pega leve, Rafa." },
        { who: 1, text: "Voltei. Perdi alguma coisa?" },
      ] as DemoLine[],
      analysis: {
        title: "Fora do Discord, o Eldon analisa",
        idle: "Esperando alguém falar",
        transcript: "Transcrição",
        verdict: "Avaliação",
        fine: "Dentro do limite. Não fica salvo.",
        flagged: "Passou do limite. Vai para o painel.",
      },
      report: {
        title: "Painel do Eldon",
        when: "agora",
        reason: "Ofensa direta a outro participante.",
      },
    },
    people: {
      title: "Feito para proteger quem está ouvindo",
      groups: [
        {
          name: "Segurança de crianças",
          text: "Em servidor de jogo, criança e adulto dividem o mesmo canal de voz. Por isso o Eldon julga toda fala pela mesma pergunta: isto é impróprio para menores de 18 anos?",
        },
        {
          name: "Moderação de voz em geral",
          text: "Serve também para comunidades, campeonatos e grupos de amigos. Quem modera recebe o trecho pronto para ouvir, sem passar a noite dentro da call.",
        },
      ],
      stream: {
        title: "O que acende o farol",
        categories: ["Insultos", "Palavrões", "Discurso de ódio", "Ameaças", "Conteúdo sexual", "Drogas"],
        description:
          "Animação: frases ditas em uma call passam sob o farol. As impróprias ficam laranja, com o motivo; as outras seguem sem ser salvas.",
        note: "Frases de exemplo",
        pause: "Pausar frases",
        play: "Retomar frases",
        phrases: [
          { text: "Boa, time, ganhamos!" },
          { text: "Cala a boca, seu lixo.", flag: "Insulto" },
          { text: "Alguém tem poção sobrando?" },
          { text: "Amanhã tem prova de matemática." },
          { text: "Vou te achar na rua.", flag: "Ameaça" },
          { text: "Mata o chefão pela esquerda!" },
          { text: "Minha mãe tá chamando, já volto." },
          { text: "Que merda de partida.", flag: "Palavrão" },
          { text: "Quem puxa o próximo mapa?" },
          { text: "Atira, atira, ele tá sem vida!" },
          { text: "Tenho um baseado aqui, quer?", flag: "Drogas" },
          { text: "Quinta tem campeonato." },
        ] as StreamPhrase[],
      },
    },
    trail: {
      title: "O caminho de uma frase",
      steps: [
        {
          name: "Ouve",
          text: "Cada pessoa é gravada separadamente, em trechos de até 9 segundos.",
        },
        {
          name: "Transcreve",
          text: "O Whisper, rodando na Groq, transforma o áudio em texto em português.",
        },
        {
          name: "Avalia",
          text: "Um modelo de linguagem decide se a frase é imprópria para menores de 18 anos e diz por quê.",
        },
        {
          name: "Acende o farol",
          text: "Se for imprópria, ela vai para o painel com autor, motivo e áudio. Se não for, o trecho não é salvo.",
        },
      ],
    },
    record: {
      title: "Bot de texto não ouve a call",
      text: "Quando a ofensa é falada, não sobra mensagem para denunciar: vira a palavra de um contra a do outro. O Eldon deixa um registro para a moderação decidir com calma.",
      points: [
        "Quem falou, em qual canal e quando",
        "A transcrição, com os termos ofensivos marcados",
        "O motivo apontado pelo modelo",
        "O áudio original, para ouvir antes de agir",
      ],
      typing: (name: string) => `${name} está digitando...`,
      chat: [
        { who: 0, text: "O Rafa me xingou na call." },
        { who: 2, text: "Xinguei nada." },
        { who: 1, text: "Nem vi, tava pegando água." },
      ],
    },
    night: {
      title: "Cinco horas de call, três trechos salvos",
      text: "O resto é conversa, e conversa não fica guardada. Quando a frase está dentro do limite, o áudio e a transcrição não vão para o banco.",
      switchLabel: "O que mostrar da noite",
      everything: "Tudo o que foi dito",
      saved: "O que ficou salvo",
      hours: ["20h", "21h", "22h", "23h", "0h", "1h"],
      note: "Noite de exemplo",
      clips: [
        { when: "21:45", user: "Nando", text: "Joga direito, seu idiota.", reason: "Insulto a outro jogador." },
        { when: "23:06", user: "Duda", text: "Que merda de time é esse?", reason: "Palavrão." },
        { when: "00:32", user: "Rafa", text: "Vou te achar na rua, otário.", reason: "Ameaça e insulto direto." },
      ],
    },
    setup: {
      title: "O Eldon roda na sua máquina",
      text: "Não há nada para assinar: você baixa o código e liga o seu próprio Eldon. O guia no GitHub explica cada passo, das chaves ao primeiro !start.",
      steps: [
        { name: "Baixe o código", text: "O bot, a API e o painel estão no mesmo repositório." },
        { name: "Configure", text: "Um comando prepara tudo e diz quais chaves do Discord e da Groq faltam." },
        { name: "Chame para a call", text: "Ligue o Eldon, escolha o canal de voz no painel e digite !start no Discord." },
      ],
      missing: "Falta preencher no .env:",
      running: "Painel aberto em http://localhost:5173",
      chatUser: "Você",
      chatReply: "Entrei no canal de voz Resenha.",
    },
    questions: {
      title: "Antes de usar",
      items: [
        {
          question: "Ele substitui um adulto por perto?",
          answer: "Não. O Eldon ajuda quem cuida do servidor a saber o que aconteceu, mas pode deixar algo passar. Criança em call ainda precisa de um adulto por perto.",
        },
        {
          question: "O Eldon silencia ou expulsa alguém?",
          answer: "Não. Ele separa o trecho e mostra no painel. O que fazer com a pessoa é decisão da moderação.",
        },
        {
          question: "Para onde vai o áudio?",
          answer: "Os trechos vão para a Groq, que transcreve e avalia. Só os impróprios ficam salvos, no banco de dados de quem roda o Eldon.",
        },
        {
          question: "Ele pode errar?",
          answer: "Pode. Quem transcreve e avalia são modelos de IA, por isso o áudio vai junto para você conferir.",
        },
        {
          question: "As pessoas sabem que ele está ali?",
          answer: "Ele aparece na lista de participantes, como qualquer bot. Mesmo assim, avise o servidor antes.",
        },
        {
          question: "Ele entende outros idiomas?",
          answer: "Por enquanto, só português.",
        },
      ],
    },
    closing: {
      title: "O nome vem da colina",
      text: "Em inglês antigo, “dūn” é colina, e é daí que vem o final de Eldon. Era no alto das colinas que ficava a fogueira de alerta: alguém passava a noite acordado para que os outros pudessem dormir.",
      poke: "Cutucar o Eldon",
    },
    footer: "Segurança de crianças e moderação de voz no Discord",
    source: "Código no GitHub",
  },
  dashboard: {
    title: "Seus servidores",
    watched: (n: number) => (n === 1 ? "1 com vigia" : `${n} com vigia`),
    unwatched: (n: number) => (n === 1 ? "1 sem vigia" : `${n} sem vigia`),
    watchedTitle: "Com o Eldon de vigia",
    unwatchedTitle: "Ainda sem vigia",
    owner: "Você é dono",
    manager: "Você gerencia",
    open: "Abrir",
    add: "Adicionar o Eldon",
    settings: "Configurações",
    loading: "Buscando seus servidores no Discord",
    signedOutTitle: "Entre para ver seus servidores",
    signedOutText: "O painel usa sua conta do Discord para listar os servidores que você gerencia.",
    emptyTitle: "Nenhum servidor por aqui",
    emptyText: "Você precisa ser dono ou ter a permissão Gerenciar Servidor em pelo menos um servidor do Discord.",
  },
  server: {
    back: "Servidores",
    active: "Eldon ativo",
    inactive: "Eldon inativo",
    loadingTitle: "Carregando o servidor",
    invalidTitle: "Servidor inválido",
    invalidText: "O endereço não traz o identificador do servidor.",
    notFoundTitle: "Servidor não encontrado",
    notFoundText: "Ele não está entre os servidores que você gerencia. Confira se entrou com a conta certa.",
    backToDashboard: "Voltar aos servidores",
    flagged: {
      title: "Separado para você",
      count: (n: number) => (n === 1 ? "1 trecho" : `${n} trechos`),
      refresh: "Atualizar",
      refreshing: "Atualizando",
      loading: "Buscando os trechos separados",
      error: "Não foi possível carregar os trechos separados. Tente atualizar.",
      emptyTitle: "Tudo calmo na call",
      emptyText: "Quando alguém passar do limite no canal vigiado, o trecho aparece aqui com o áudio.",
      reason: "Motivo",
      noReason: "O modelo não informou o motivo.",
      noText: "Transcrição vazia.",
      reviewed: "Revisado",
      play: "Ouvir trecho",
      pause: "Pausar trecho",
      seek: "Posição no áudio",
      audioError: "Não foi possível tocar este áudio.",
    },
    post: {
      title: "Posto de vigia",
      channel: "Canal de voz",
      placeholder: "Escolha um canal",
      loadingChannels: "Carregando canais",
      noChannels: "Nenhum canal de voz",
      hint: "O Eldon entra neste canal quando alguém digita !start no servidor.",
      noChannelsHint: "O Eldon envia a lista de canais quando entra no servidor. Convide-o e recarregue a página.",
      channelsError: "Não foi possível carregar os canais do servidor.",
      settingsError: "Não foi possível carregar as configurações salvas do servidor.",
      save: "Salvar canal",
      saving: "Salvando",
      saved: "Canal salvo. Digite !start no servidor para o Eldon entrar.",
      cleared: "O Eldon não tem mais canal definido.",
      saveError: "Não foi possível salvar o canal. Tente de novo.",
    },
    details: {
      title: "Dados técnicos",
      addedAt: "Adicionado em",
      updatedAt: "Última alteração",
      serverId: "ID do servidor",
      channelId: "ID do canal",
      internalId: "ID interno",
      none: "Ainda não há",
    },
  },
};

export type Copy = typeof pt;

const en: Copy = {
  common: {
    login: "Log in with Discord",
    logout: "Sign out",
    invite: "Invite Eldon",
    home: "Home",
    language: "Language",
    mainNav: "Main",
    brandHome: "Eldon, home page",
  },
  home: {
    title: "Kids on the call.\nEldon on watch.",
    subtitle:
      "Eldon is an open-source project for child safety and voice moderation on Discord. It listens to the call and sets aside, with the audio, whatever is unsuitable for under-18s.",
    guide: "Learn to use it on GitHub",
    demo: {
      description:
        "Simulation: Lia, Theo and Rafa talk in a Discord voice channel with Eldon.AI on the call. Rafa insults someone. Outside of Discord, Eldon transcribes the clip, weighs it and files the insult in the dashboard, with the reason and the audio.",
      note: "Simulation with made-up people",
      pause: "Pause simulation",
      play: "Resume simulation",
      server: "Dragon’s Tavern",
      channel: "Hangout",
      textGroup: "Text channels",
      voiceGroup: "Voice channels",
      textChannels: ["general", "memes", "find-a-team"],
      connected: "Voice connected",
      people: ["Lia", "Theo", "Rafa"],
      lines: [
        { who: 0, text: "One more round? I’ll lead." },
        { who: 1, text: "Hang on, grabbing some water." },
        { who: 2, text: "Shut up, you idiot, get off this server.", offensive: "idiot" },
        { who: 0, text: "Hey, take it easy, Rafa." },
        { who: 1, text: "I’m back. Did I miss anything?" },
      ],
      analysis: {
        title: "Outside of Discord, Eldon gets to work",
        idle: "Waiting for someone to speak",
        transcript: "Transcript",
        verdict: "Verdict",
        fine: "Within the line. Not saved.",
        flagged: "Over the line. Off to the dashboard.",
      },
      report: {
        title: "Eldon dashboard",
        when: "now",
        reason: "Direct insult aimed at another participant.",
      },
    },
    people: {
      title: "Made to protect whoever is listening",
      groups: [
        {
          name: "Child safety",
          text: "On gaming servers, kids and adults share the same voice channel. So Eldon weighs every sentence with the same question: is this unsuitable for under-18s?",
        },
        {
          name: "Voice moderation in general",
          text: "It also works for communities, tournaments and groups of friends. Moderators get the clip ready to play, without spending the night on the call.",
        },
      ],
      stream: {
        title: "What lights the beacon",
        categories: ["Insults", "Swearing", "Hate speech", "Threats", "Sexual content", "Drugs"],
        description:
          "Animation: sentences spoken on a call pass under the beacon. Unsuitable ones turn orange, with the reason; the others move on without being saved.",
        note: "Example sentences",
        pause: "Pause sentences",
        play: "Resume sentences",
        phrases: [
          { text: "Nice one, team, we won!" },
          { text: "Shut up, you piece of trash.", flag: "Insult" },
          { text: "Anyone got a spare potion?" },
          { text: "I have a maths test tomorrow." },
          { text: "I’ll find you on the street.", flag: "Threat" },
          { text: "Kill the boss from the left!" },
          { text: "My mum’s calling, be right back." },
          { text: "What a shit match.", flag: "Swearing" },
          { text: "Who’s picking the next map?" },
          { text: "Shoot, shoot, he’s almost dead!" },
          { text: "I’ve got a joint here, want some?", flag: "Drugs" },
          { text: "Tournament’s on Thursday." },
        ],
      },
    },
    trail: {
      title: "The path of a sentence",
      steps: [
        {
          name: "Listens",
          text: "Each person is recorded separately, in clips of up to 9 seconds.",
        },
        {
          name: "Transcribes",
          text: "Whisper, running on Groq, turns the audio into Portuguese text.",
        },
        {
          name: "Weighs it",
          text: "A language model decides whether the sentence is unsuitable for under-18s and says why.",
        },
        {
          name: "Lights the beacon",
          text: "If it is, it goes to the dashboard with speaker, reason and audio. If not, the clip isn’t saved.",
        },
      ],
    },
    record: {
      title: "Text bots can’t hear the call",
      text: "When abuse is spoken there’s no message to report, just one person’s word against another’s. Eldon leaves a record so moderators can decide calmly.",
      points: [
        "Who spoke, in which channel and when",
        "The transcript, with offensive words marked",
        "The reason given by the model",
        "The original audio, to hear before acting",
      ],
      typing: (name) => `${name} is typing...`,
      chat: [
        { who: 0, text: "Rafa insulted me on the call." },
        { who: 2, text: "No I didn’t." },
        { who: 1, text: "Missed it, I was getting water." },
      ],
    },
    night: {
      title: "Five hours of voice chat, three clips saved",
      text: "The rest is conversation, and conversation isn’t kept. When a sentence is within the line, neither its audio nor its transcript goes to the database.",
      switchLabel: "What to show from the night",
      everything: "All that was said",
      saved: "What was saved",
      hours: ["8pm", "9pm", "10pm", "11pm", "12am", "1am"],
      note: "Example night",
      clips: [
        { when: "21:45", user: "Nando", text: "Joga direito, seu idiota.", reason: "Insult aimed at another player." },
        { when: "23:06", user: "Duda", text: "Que merda de time é esse?", reason: "Swearing." },
        { when: "00:32", user: "Rafa", text: "Vou te achar na rua, otário.", reason: "Threat and direct insult." },
      ],
    },
    setup: {
      title: "Eldon runs on your machine",
      text: "There’s nothing to sign up for: you download the code and run your own Eldon. The guide on GitHub walks through every step, from the keys to the first !start.",
      steps: [
        { name: "Get the code", text: "The bot, the API and the dashboard live in one repository." },
        { name: "Set it up", text: "One command prepares everything and tells you which Discord and Groq keys are missing." },
        { name: "Call it in", text: "Start Eldon, pick the voice channel in the dashboard and type !start on Discord." },
      ],
      missing: "Falta preencher no .env:",
      running: "Dashboard open at http://localhost:5173",
      chatUser: "You",
      chatReply: "Entrei no canal de voz Hangout.",
    },
    questions: {
      title: "Before you use it",
      items: [
        {
          question: "Does it replace having an adult around?",
          answer: "No. Eldon helps whoever runs the server know what happened, but it can miss things. Kids on a call still need an adult nearby.",
        },
        {
          question: "Does Eldon mute or kick anyone?",
          answer: "No. It sets the clip aside and shows it in the dashboard. What happens next is up to your moderators.",
        },
        {
          question: "Where does the audio go?",
          answer: "Clips go to Groq, which transcribes and weighs them. Only the unsuitable ones are saved, in the database of whoever runs Eldon.",
        },
        {
          question: "Can it get things wrong?",
          answer: "Yes. AI models do the transcribing and the weighing, so the audio comes along for you to check.",
        },
        {
          question: "Do people know it’s there?",
          answer: "It shows up in the participant list like any bot. Even so, tell your server beforehand.",
        },
        {
          question: "Does it understand other languages?",
          answer: "Only Portuguese for now.",
        },
      ],
    },
    closing: {
      title: "The name comes from the hill",
      text: "In Old English, “dūn” means hill, and that’s where the end of Eldon comes from. Hilltops were where the warning fire stood: someone stayed up all night so that everyone else could sleep.",
      poke: "Poke Eldon",
    },
    footer: "Child safety and voice moderation on Discord",
    source: "Source on GitHub",
  },
  dashboard: {
    title: "Your servers",
    watched: (n) => `${n} on watch`,
    unwatched: (n) => `${n} unwatched`,
    watchedTitle: "Eldon is on watch",
    unwatchedTitle: "Not watched yet",
    owner: "You own it",
    manager: "You manage it",
    open: "Open",
    add: "Add Eldon",
    settings: "Settings",
    loading: "Fetching your servers from Discord",
    signedOutTitle: "Log in to see your servers",
    signedOutText: "The dashboard uses your Discord account to list the servers you manage.",
    emptyTitle: "No servers here",
    emptyText: "You need to own a Discord server, or have the Manage Server permission in at least one.",
  },
  server: {
    back: "Servers",
    active: "Eldon active",
    inactive: "Eldon inactive",
    loadingTitle: "Loading the server",
    invalidTitle: "Invalid server",
    invalidText: "The address is missing the server identifier.",
    notFoundTitle: "Server not found",
    notFoundText: "It isn’t among the servers you manage. Check that you logged in with the right account.",
    backToDashboard: "Back to servers",
    flagged: {
      title: "Set aside for you",
      count: (n) => (n === 1 ? "1 clip" : `${n} clips`),
      refresh: "Refresh",
      refreshing: "Refreshing",
      loading: "Fetching the clips set aside",
      error: "The clips couldn’t be loaded. Try refreshing.",
      emptyTitle: "All quiet on the call",
      emptyText: "When someone crosses the line in the watched channel, the clip shows up here with its audio.",
      reason: "Reason",
      noReason: "The model gave no reason.",
      noText: "Empty transcript.",
      reviewed: "Reviewed",
      play: "Play clip",
      pause: "Pause clip",
      seek: "Audio position",
      audioError: "This audio couldn’t be played.",
    },
    post: {
      title: "Watch post",
      channel: "Voice channel",
      placeholder: "Choose a channel",
      loadingChannels: "Loading channels",
      noChannels: "No voice channels",
      hint: "Eldon joins this channel when someone types !start in the server.",
      noChannelsHint: "Eldon sends the channel list when it joins the server. Invite it, then reload this page.",
      channelsError: "The server’s channels couldn’t be loaded.",
      settingsError: "The saved settings for this server couldn’t be loaded.",
      save: "Save channel",
      saving: "Saving",
      saved: "Channel saved. Type !start in the server for Eldon to join.",
      cleared: "Eldon no longer has a channel set.",
      saveError: "The channel couldn’t be saved. Try again.",
    },
    details: {
      title: "Technical details",
      addedAt: "Added",
      updatedAt: "Last change",
      serverId: "Server ID",
      channelId: "Channel ID",
      internalId: "Internal ID",
      none: "Not yet",
    },
  },
};

export const copyByLocale: Record<Locale, Copy> = { "pt-BR": pt, en };

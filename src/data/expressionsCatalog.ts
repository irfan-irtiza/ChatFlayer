export interface EmojiCategory {
  id: string;
  name: string;
  icon: string;
  emojis: { char: string; keywords: string }[];
}

export interface StickerItem {
  id: string;
  title: string;
  packId: string;
  url: string;
  keywords: string;
}

export interface StickerPack {
  id: string;
  name: string;
  author: string;
  badge: string;
  icon: string;
  stickers: StickerItem[];
}

export interface GifItem {
  id: string;
  title: string;
  category: string;
  url: string;
  keywords: string;
}

export const SKIN_TONES: { id: string; label: string; modifier: string; swatch: string }[] = [
  { id: 'default', label: 'Default', modifier: '', swatch: '#FFC83D' },
  { id: 'light', label: 'Light', modifier: '\u{1F3FB}', swatch: '#F7D7C4' },
  { id: 'medium-light', label: 'Medium-Light', modifier: '\u{1F3FC}', swatch: '#D8B094' },
  { id: 'medium', label: 'Medium', modifier: '\u{1F3FD}', swatch: '#BB9167' },
  { id: 'medium-dark', label: 'Medium-Dark', modifier: '\u{1F3FE}', swatch: '#8E562E' },
  { id: 'dark', label: 'Dark', modifier: '\u{1F3FF}', swatch: '#613D30' }
];

// Helper to generate crisp, transparent-background illustrated vector stickers with subtle CSS/SMIL animations
export function createIllustratedSticker(
  bgGradStart: string,
  bgGradEnd: string,
  accentColor: string,
  emoji: string,
  topLabel: string,
  bottomLabel: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgGradStart}" />
        <stop offset="100%" stop-color="${bgGradEnd}" />
      </linearGradient>
      <filter id="s" x="-12%" y="-12%" width="124%" height="124%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.32" />
      </filter>
    </defs>
    <g filter="url(#s)">
      <rect x="18" y="18" width="184" height="184" rx="46" fill="url(#g)" stroke="#FFFFFF" stroke-width="7" />
      <circle cx="170" cy="48" r="18" fill="${accentColor}" opacity="0.35" />
      <circle cx="48" cy="165" r="24" fill="#FFFFFF" opacity="0.16" />
      <text x="110" y="114" font-size="74" text-anchor="middle" dominant-baseline="central">${emoji}</text>
      ${
        topLabel
          ? `<rect x="34" y="18" width="152" height="32" rx="16" fill="#111B21" opacity="0.88" />
             <text x="110" y="39" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="15" fill="#FFFFFF" text-anchor="middle" letter-spacing="1">${topLabel}</text>`
          : ''
      }
      ${
        bottomLabel
          ? `<rect x="24" y="160" width="172" height="40" rx="20" fill="#FFFFFF" stroke="#111B21" stroke-width="4" />
             <text x="110" y="186" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="18" fill="#111B21" text-anchor="middle" letter-spacing="0.5">${bottomLabel}</text>`
          : ''
      }
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Helper to create looping animated SVG GIF-style reaction cards that work offline & online at 60fps
export function createAnimatedReactionGif(
  bgStart: string,
  bgEnd: string,
  mainEmoji: string,
  sparkleEmoji: string,
  caption: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgStart}">
          <animate attributeName="stop-color" values="${bgStart};${bgEnd};${bgStart}" dur="3.2s" repeatCount="indefinite" />
        </stop>
        <stop offset="100%" stop-color="${bgEnd}">
          <animate attributeName="stop-color" values="${bgEnd};${bgStart};${bgEnd}" dur="3.2s" repeatCount="indefinite" />
        </stop>
      </linearGradient>
    </defs>
    <rect width="320" height="220" rx="20" fill="url(#bg)" />
    <circle cx="60" cy="50" r="28" fill="#FFFFFF" opacity="0.12">
      <animate attributeName="r" values="20;36;20" dur="2.2s" repeatCount="indefinite" />
    </circle>
    <circle cx="265" cy="165" r="36" fill="#FFFFFF" opacity="0.12">
      <animate attributeName="r" values="36;22;36" dur="2.5s" repeatCount="indefinite" />
    </circle>
    <g>
      <animateTransform attributeName="transform" type="translate" values="0,-6; 0,6; 0,-6" dur="1.1s" repeatCount="indefinite" />
      <text x="160" y="96" font-size="72" text-anchor="middle" dominant-baseline="central">${mainEmoji}</text>
    </g>
    <text x="68" y="75" font-size="28" text-anchor="middle">
      <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />
      ${sparkleEmoji}
    </text>
    <text x="252" y="70" font-size="28" text-anchor="middle">
      <animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite" />
      ${sparkleEmoji}
    </text>
    <rect x="30" y="162" width="260" height="40" rx="12" fill="#0B141A" opacity="0.78" />
    <text x="160" y="188" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="800" font-size="19" fill="#FFFFFF" text-anchor="middle" letter-spacing="1.2">${caption}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    name: 'Smileys & People',
    icon: '😀',
    emojis: [
      { char: '😀', keywords: 'grinning smile happy face' },
      { char: '😃', keywords: 'smiley happy joy' },
      { char: '😄', keywords: 'smile laugh happy' },
      { char: '😁', keywords: 'grin teeth happy' },
      { char: '😆', keywords: 'laughing xd haha' },
      { char: '😅', keywords: 'sweat smile relief phew' },
      { char: '🤣', keywords: 'rofl lol rolling laughing' },
      { char: '😂', keywords: 'joy tears laugh lol crying' },
      { char: '🙂', keywords: 'slightly smiling friendly' },
      { char: '🙃', keywords: 'upside down silly' },
      { char: '🫠', keywords: 'melting hot awkward' },
      { char: '😉', keywords: 'wink flirt' },
      { char: '😊', keywords: 'blush warm smile' },
      { char: '😇', keywords: 'innocent angel halo' },
      { char: '🥰', keywords: 'smiling hearts love adore' },
      { char: '😍', keywords: 'heart eyes love crush' },
      { char: '🤩', keywords: 'star struck excited wow' },
      { char: '😘', keywords: 'kissing heart blow kiss' },
      { char: '😗', keywords: 'kissing whistle' },
      { char: '😚', keywords: 'kissing closed eyes' },
      { char: '😋', keywords: 'yum delicious tasty tongue' },
      { char: '😛', keywords: 'stuck out tongue playful' },
      { char: '😜', keywords: 'wink tongue crazy' },
      { char: '🤪', keywords: 'zany goofy wild' },
      { char: '😝', keywords: 'squinting tongue' },
      { char: '🤑', keywords: 'money mouth rich cash' },
      { char: '🤗', keywords: 'hugging warm hug' },
      { char: '🤭', keywords: 'hand over mouth oops giggle' },
      { char: '🫢', keywords: 'gasp shock' },
      { char: '🫣', keywords: 'peeking shy' },
      { char: '🤫', keywords: 'shushing quiet secret' },
      { char: '🤔', keywords: 'thinking hmm ponder' },
      { char: '🫡', keywords: 'salute respect yes sir' },
      { char: '🤐', keywords: 'zipper mouth sealed' },
      { char: '🤨', keywords: 'raised eyebrow skeptical' },
      { char: '😐', keywords: 'neutral straight face' },
      { char: '😑', keywords: 'expressionless tired' },
      { char: '😶', keywords: 'no mouth speechless' },
      { char: '🫥', keywords: 'dotted line invisible' },
      { char: '😏', keywords: 'smirk sly cool' },
      { char: '😒', keywords: 'unamused side eye' },
      { char: '🙄', keywords: 'eye roll whatever' },
      { char: '😬', keywords: 'grimacing awkward yikes' },
      { char: '😮‍💨', keywords: 'exhale sigh relief' },
      { char: '😌', keywords: 'relieved calm peaceful' },
      { char: '😔', keywords: 'pensive sad down' },
      { char: '😪', keywords: 'sleepy tired' },
      { char: '🤤', keywords: 'drooling yummy' },
      { char: '😴', keywords: 'sleeping zzz' },
      { char: '😷', keywords: 'mask sick doctor' },
      { char: '🤒', keywords: 'thermometer fever' },
      { char: '🤕', keywords: 'bandage hurt' },
      { char: '🤢', keywords: 'nauseated sick gross' },
      { char: '🤮', keywords: 'vomiting puke' },
      { char: '🤧', keywords: 'sneezing bless you' },
      { char: '🥵', keywords: 'hot face spicy sweat' },
      { char: '🥶', keywords: 'cold freezing ice' },
      { char: '🥴', keywords: 'woozy dizzy' },
      { char: '😵', keywords: 'dizzy knocked out' },
      { char: '🤯', keywords: 'exploding head mind blown' },
      { char: '🤠', keywords: 'cowboy hat yeehaw' },
      { char: '🥳', keywords: 'partying celebrate birthday' },
      { char: '🥸', keywords: 'disguise glasses incognito' },
      { char: '😎', keywords: 'sunglasses cool boss' },
      { char: '🤓', keywords: 'nerd glasses geek smart' },
      { char: '🧐', keywords: 'monocle inspect classy' },
      { char: '😕', keywords: 'confused unsure' },
      { char: '🫤', keywords: 'diagonal mouth meh' },
      { char: '😟', keywords: 'worried concerned' },
      { char: '🙁', keywords: 'slightly frowning' },
      { char: '😮', keywords: 'open mouth wow surprised' },
      { char: '😯', keywords: 'hushed surprised' },
      { char: '😲', keywords: 'astonished shocked' },
      { char: '😳', keywords: 'flushed embarrassed' },
      { char: '🥺', keywords: 'pleading puppy eyes please' },
      { char: '🥹', keywords: 'holding back tears proud grateful' },
      { char: '😦', keywords: 'frowning open mouth' },
      { char: '😧', keywords: 'anguished' },
      { char: '😨', keywords: 'fearful scared' },
      { char: '😰', keywords: 'anxious cold sweat' },
      { char: '😥', keywords: 'sad relieved' },
      { char: '😢', keywords: 'crying tear sad' },
      { char: '😭', keywords: 'sob loud crying bawling' },
      { char: '😱', keywords: 'screaming fear omg' },
      { char: '😖', keywords: 'confounded' },
      { char: '😣', keywords: 'persevering' },
      { char: '😞', keywords: 'disappointed' },
      { char: '😓', keywords: 'downcast sweat' },
      { char: '😩', keywords: 'weary exhausted' },
      { char: '😫', keywords: 'tired' },
      { char: '🥱', keywords: 'yawning bored sleepy' },
      { char: '😤', keywords: 'triumph steam nose proud' },
      { char: '😡', keywords: 'pouting angry mad rage' },
      { char: '😠', keywords: 'angry mad annoyed' },
      { char: '🤬', keywords: 'cursing symbols swearing' },
      { char: '😈', keywords: 'smiling imp devil horns' },
      { char: '👿', keywords: 'angry imp' },
      { char: '💀', keywords: 'skull dead i cant' },
      { char: '☠️', keywords: 'skull crossbones danger' },
      { char: '🤡', keywords: 'clown circus' },
      { char: '👻', keywords: 'ghost spooky boo' },
      { char: '👽', keywords: 'alien ufo space' },
      { char: '🤖', keywords: 'robot ai bot' }
    ]
  },
  {
    id: 'gestures',
    name: 'Hands & Gestures',
    icon: '👋',
    emojis: [
      { char: '👋', keywords: 'wave hello hi bye' },
      { char: '🤚', keywords: 'raised back of hand' },
      { char: '🖐️', keywords: 'hand splayed five' },
      { char: '✋', keywords: 'raised hand stop high five' },
      { char: '🖖', keywords: 'vulcan salute spock' },
      { char: '🫱', keywords: 'rightwards hand' },
      { char: '🫲', keywords: 'leftwards hand' },
      { char: '🫳', keywords: 'palm down' },
      { char: '🫴', keywords: 'palm up offer' },
      { char: '👌', keywords: 'ok hand perfect nice' },
      { char: '🤌', keywords: 'pinched fingers italian chef kiss' },
      { char: '🤏', keywords: 'pinching hand tiny small' },
      { char: '✌️', keywords: 'victory peace two' },
      { char: '🤞', keywords: 'crossed fingers luck hope' },
      { char: '🫰', keywords: 'hand with index and thumb crossed finger heart' },
      { char: '🤟', keywords: 'love you gesture rock' },
      { char: '🤘', keywords: 'sign of the horns rock metal' },
      { char: '🤙', keywords: 'call me hand shaka' },
      { char: '👈', keywords: 'point left' },
      { char: '👉', keywords: 'point right' },
      { char: '👆', keywords: 'point up' },
      { char: '🖕', keywords: 'middle finger' },
      { char: '👇', keywords: 'point down' },
      { char: '☝️', keywords: 'index pointing up one' },
      { char: '🫵', keywords: 'index pointing at viewer you' },
      { char: '👍', keywords: 'thumbs up like approve yes lgtm' },
      { char: '👎', keywords: 'thumbs down dislike no' },
      { char: '✊', keywords: 'raised fist power solidarity' },
      { char: '👊', keywords: 'oncoming fist bump bro' },
      { char: '🤛', keywords: 'left fist bump' },
      { char: '🤜', keywords: 'right fist bump' },
      { char: '👏', keywords: 'clapping applause bravo congrats' },
      { char: '🙌', keywords: 'raising hands hooray praise yay' },
      { char: '🫶', keywords: 'heart hands love grateful' },
      { char: '👐', keywords: 'open hands' },
      { char: '🤲', keywords: 'palms up together prayer' },
      { char: '🤝', keywords: 'handshake deal agreement' },
      { char: '🙏', keywords: 'folded hands pray thank you please namaste' },
      { char: '✍️', keywords: 'writing hand note' },
      { char: '💅', keywords: 'nail polish slay sassy' },
      { char: '🤳', keywords: 'selfie phone' },
      { char: '💪', keywords: 'flexed biceps strong muscle gym' },
      { char: '🧠', keywords: 'brain smart genius' },
      { char: '👀', keywords: 'eyes looking peeking' },
      { char: '👁️', keywords: 'eye' },
      { char: '🫦', keywords: 'biting lip' }
    ]
  },
  {
    id: 'hearts',
    name: 'Hearts & Symbols',
    icon: '❤️',
    emojis: [
      { char: '❤️', keywords: 'red heart love' },
      { char: '🩷', keywords: 'pink heart cute love' },
      { char: '🧡', keywords: 'orange heart' },
      { char: '💛', keywords: 'yellow heart' },
      { char: '💚', keywords: 'green heart' },
      { char: '💙', keywords: 'blue heart' },
      { char: '🩵', keywords: 'light blue heart' },
      { char: '💜', keywords: 'purple heart' },
      { char: '🖤', keywords: 'black heart' },
      { char: '🩶', keywords: 'grey heart' },
      { char: '🤍', keywords: 'white heart pure' },
      { char: '🤎', keywords: 'brown heart' },
      { char: '💔', keywords: 'broken heart sad' },
      { char: '❤️‍🔥', keywords: 'heart on fire passion' },
      { char: '❤️‍🩹', keywords: 'mending heart healing' },
      { char: '❣️', keywords: 'heart exclamation' },
      { char: '💕', keywords: 'two hearts' },
      { char: '💞', keywords: 'revolving hearts' },
      { char: '💓', keywords: 'beating heart' },
      { char: '💗', keywords: 'growing heart' },
      { char: '💖', keywords: 'sparkling heart' },
      { char: '💘', keywords: 'heart with arrow cupid' },
      { char: '💝', keywords: 'heart with ribbon gift' },
      { char: '💟', keywords: 'heart decoration' },
      { char: '💋', keywords: 'kiss mark lips' },
      { char: '💯', keywords: 'hundred points 100 real' },
      { char: '💢', keywords: 'anger symbol' },
      { char: '💥', keywords: 'collision boom explosion' },
      { char: '💫', keywords: 'dizzy star shooting' },
      { char: '💦', keywords: 'sweat droplets splash' },
      { char: '💨', keywords: 'dashing away fast wind' },
      { char: '🔥', keywords: 'fire lit hot flame' },
      { char: '✨', keywords: 'sparkles magic shine' },
      { char: '🌟', keywords: 'glowing star' },
      { char: '⭐', keywords: 'star favorite' },
      { char: '⚡', keywords: 'high voltage lightning zap fast' },
      { char: '💎', keywords: 'gem stone diamond' },
      { char: '👑', keywords: 'crown king queen boss' },
      { char: '✅', keywords: 'check mark button done verified' },
      { char: '☑️', keywords: 'check box' },
      { char: '❌', keywords: 'cross mark no cancel' },
      { char: '❗', keywords: 'exclamation mark alert' },
      { char: '❓', keywords: 'question mark' },
      { char: '♻️', keywords: 'recycling' },
      { char: '🔔', keywords: 'bell notification' },
      { char: '🎵', keywords: 'musical note song' },
      { char: '🎶', keywords: 'musical notes music' }
    ]
  },
  {
    id: 'animals',
    name: 'Animals & Nature',
    icon: '🐶',
    emojis: [
      { char: '🐶', keywords: 'dog face puppy pet' },
      { char: '🐱', keywords: 'cat face kitty meow' },
      { char: '🐭', keywords: 'mouse face' },
      { char: '🐹', keywords: 'hamster' },
      { char: '🐰', keywords: 'rabbit bunny' },
      { char: '🦊', keywords: 'fox clever' },
      { char: '🐻', keywords: 'bear' },
      { char: '🐼', keywords: 'panda cute' },
      { char: '🐻‍❄️', keywords: 'polar bear' },
      { char: '🐨', keywords: 'koala' },
      { char: '🐯', keywords: 'tiger' },
      { char: '🦁', keywords: 'lion king' },
      { char: '🐮', keywords: 'cow' },
      { char: '🐷', keywords: 'pig' },
      { char: '🐸', keywords: 'frog meme' },
      { char: '🐵', keywords: 'monkey' },
      { char: '🙈', keywords: 'see no evil monkey shy' },
      { char: '🙉', keywords: 'hear no evil monkey' },
      { char: '🙊', keywords: 'speak no evil monkey oops' },
      { char: '🐔', keywords: 'chicken' },
      { char: '🐧', keywords: 'penguin' },
      { char: '🐦', keywords: 'bird' },
      { char: '🦅', keywords: 'eagle' },
      { char: '🦆', keywords: 'duck' },
      { char: '🦉', keywords: 'owl wise' },
      { char: '🐺', keywords: 'wolf' },
      { char: '🦄', keywords: 'unicorn magic' },
      { char: '🐝', keywords: 'honeybee bee' },
      { char: '🦋', keywords: 'butterfly' },
      { char: '🐢', keywords: 'turtle slow' },
      { char: '🐍', keywords: 'snake' },
      { char: '🦖', keywords: 't-rex dinosaur' },
      { char: '🐙', keywords: 'octopus' },
      { char: '🐬', keywords: 'dolphin' },
      { char: '🦈', keywords: 'shark' },
      { char: '🌸', keywords: 'cherry blossom flower' },
      { char: '🌹', keywords: 'rose flower love' },
      { char: '🌻', keywords: 'sunflower' },
      { char: '🌴', keywords: 'palm tree beach' },
      { char: '🍀', keywords: 'four leaf clover luck' },
      { char: '🌈', keywords: 'rainbow' },
      { char: '☀️', keywords: 'sun sunny' },
      { char: '🌙', keywords: 'crescent moon night' },
      { char: '🌍', keywords: 'globe earth world' }
    ]
  },
  {
    id: 'food',
    name: 'Food & Drink',
    icon: '🍕',
    emojis: [
      { char: '🍏', keywords: 'green apple' },
      { char: '🍎', keywords: 'red apple' },
      { char: '🍊', keywords: 'tangerine orange' },
      { char: '🍋', keywords: 'lemon' },
      { char: '🍌', keywords: 'banana' },
      { char: '🍉', keywords: 'watermelon' },
      { char: '🍇', keywords: 'grapes' },
      { char: '🍓', keywords: 'strawberry' },
      { char: '🍒', keywords: 'cherries' },
      { char: '🍑', keywords: 'peach' },
      { char: '🥭', keywords: 'mango' },
      { char: '🥑', keywords: 'avocado' },
      { char: '🌶️', keywords: 'hot pepper spicy' },
      { char: '🥐', keywords: 'croissant' },
      { char: '🥯', keywords: 'bagel' },
      { char: '🥞', keywords: 'pancakes breakfast' },
      { char: '🧀', keywords: 'cheese' },
      { char: '🍔', keywords: 'hamburger burger' },
      { char: '🍟', keywords: 'french fries' },
      { char: '🍕', keywords: 'pizza slice party' },
      { char: '🌭', keywords: 'hot dog' },
      { char: '🌮', keywords: 'taco' },
      { char: '🌯', keywords: 'burrito' },
      { char: '🍜', keywords: 'steaming bowl ramen noodles' },
      { char: '🍣', keywords: 'sushi' },
      { char: '🍦', keywords: 'soft ice cream' },
      { char: '🍩', keywords: 'doughnut donut' },
      { char: '🍪', keywords: 'cookie' },
      { char: '🎂', keywords: 'birthday cake celebrate' },
      { char: '🍰', keywords: 'shortcake' },
      { char: '🧁', keywords: 'cupcake' },
      { char: '🍫', keywords: 'chocolate bar' },
      { char: '🍿', keywords: 'popcorn movie drama' },
      { char: '☕', keywords: 'hot beverage coffee tea morning' },
      { char: '🧋', keywords: 'bubble tea boba' },
      { char: '🥤', keywords: 'cup with straw soda' },
      { char: '🍺', keywords: 'beer mug cheers' },
      { char: '🍻', keywords: 'clinking beer mugs cheers' },
      { char: '🥂', keywords: 'clinking glasses toast celebrate' },
      { char: '🍷', keywords: 'wine glass' },
      { char: '🍸', keywords: 'cocktail glass' }
    ]
  },
  {
    id: 'activities',
    name: 'Activities & Party',
    icon: '🎉',
    emojis: [
      { char: '🎉', keywords: 'party popper celebrate congrats' },
      { char: '🎊', keywords: 'confetti ball party' },
      { char: '🎈', keywords: 'balloon birthday' },
      { char: '🎁', keywords: 'wrapped gift present' },
      { char: '🏆', keywords: 'trophy winner champion' },
      { char: '🥇', keywords: '1st place gold medal' },
      { char: '🥈', keywords: '2nd place silver medal' },
      { char: '🥉', keywords: '3rd place bronze medal' },
      { char: '⚽', keywords: 'soccer ball football' },
      { char: '🏀', keywords: 'basketball' },
      { char: '🏈', keywords: 'american football' },
      { char: '⚾', keywords: 'baseball' },
      { char: '🎾', keywords: 'tennis' },
      { char: '🏐', keywords: 'volleyball' },
      { char: '🎯', keywords: 'direct hit bullseye target' },
      { char: '🎮', keywords: 'video game controller gaming' },
      { char: '🕹️', keywords: 'joystick arcade' },
      { char: '🎲', keywords: 'game die dice' },
      { char: '🎨', keywords: 'artist palette art design' },
      { char: '🎬', keywords: 'clapper board movie film' },
      { char: '🎤', keywords: 'microphone sing karaoke' },
      { char: '🎧', keywords: 'headphone music audio' },
      { char: '🎸', keywords: 'guitar rock' },
      { char: '🎹', keywords: 'musical keyboard piano' },
      { char: '🥁', keywords: 'drum' }
    ]
  },
  {
    id: 'travel',
    name: 'Travel & Places',
    icon: '🚀',
    emojis: [
      { char: '🚀', keywords: 'rocket launch space ship it' },
      { char: '✈️', keywords: 'airplane flight travel' },
      { char: '🚁', keywords: 'helicopter' },
      { char: '🚗', keywords: 'automobile car' },
      { char: '🚕', keywords: 'taxi cab' },
      { char: '🚙', keywords: 'sport utility vehicle' },
      { char: '🏎️', keywords: 'racing car fast' },
      { char: '🚓', keywords: 'police car' },
      { char: '🚑', keywords: 'ambulance' },
      { char: '🚒', keywords: 'fire engine' },
      { char: '🚲', keywords: 'bicycle bike' },
      { char: '🛵', keywords: 'motor scooter' },
      { char: '🚆', keywords: 'train' },
      { char: '⛵', keywords: 'sailboat' },
      { char: '🚤', keywords: 'speedboat' },
      { char: '🛳️', keywords: 'passenger ship cruise' },
      { char: '🏠', keywords: 'house home' },
      { char: '🏢', keywords: 'office building' },
      { char: '🏖️', keywords: 'beach with umbrella vacation' },
      { char: '🏝️', keywords: 'desert island' },
      { char: '🏔️', keywords: 'snow capped mountain' },
      { char: '⛺', keywords: 'tent camping' },
      { char: '🗽', keywords: 'statue of liberty nyc' },
      { char: '🗼', keywords: 'tokyo tower' },
      { char: '🎢', keywords: 'roller coaster' }
    ]
  },
  {
    id: 'objects',
    name: 'Tech & Objects',
    icon: '💻',
    emojis: [
      { char: '⌚', keywords: 'watch time' },
      { char: '📱', keywords: 'mobile phone smartphone' },
      { char: '💻', keywords: 'laptop computer code dev' },
      { char: '⌨️', keywords: 'keyboard typing' },
      { char: '🖥️', keywords: 'desktop computer monitor' },
      { char: '🖨️', keywords: 'printer' },
      { char: '🖱️', keywords: 'computer mouse' },
      { char: '📷', keywords: 'camera photo' },
      { char: '📸', keywords: 'camera with flash snapshot' },
      { char: '📹', keywords: 'video camera' },
      { char: '🎥', keywords: 'movie camera' },
      { char: '📞', keywords: 'telephone receiver call' },
      { char: '🔋', keywords: 'battery power' },
      { char: '🔌', keywords: 'electric plug' },
      { char: '💡', keywords: 'light bulb idea bright' },
      { char: '🔦', keywords: 'flashlight' },
      { char: '💰', keywords: 'money bag cash rich' },
      { char: '💵', keywords: 'dollar banknote money' },
      { char: '💳', keywords: 'credit card payment' },
      { char: '🔒', keywords: 'locked security encrypted e2ee' },
      { char: '🔓', keywords: 'unlocked' },
      { char: '🔑', keywords: 'key security password' },
      { char: '🛡️', keywords: 'shield security protection' },
      { char: '⚙️', keywords: 'gear settings' },
      { char: '🧰', keywords: 'toolbox' },
      { char: '🧲', keywords: 'magnet' },
      { char: '🧪', keywords: 'test tube science lab' },
      { char: '🧬', keywords: 'dna genetics' },
      { char: '🔭', keywords: 'telescope' },
      { char: '📡', keywords: 'satellite antenna' },
      { char: '📌', keywords: 'pushpin pin' },
      { char: '📎', keywords: 'paperclip attach' },
      { char: '📚', keywords: 'books study read' }
    ]
  }
];

export const STICKER_PACKS: StickerPack[] = [
  {
    id: 'vibe-reactions',
    name: 'Vibe & Daily Reactions',
    author: 'GlobalChat Studio',
    badge: 'Official',
    icon: '🔥',
    stickers: [
      {
        id: 'stk-vibe-1',
        title: '100% Real',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#FF416C', '#FF4B2B', '#FFE000', '💯', 'FACTS', '100% REAL'),
        keywords: '100 real facts true'
      },
      {
        id: 'stk-vibe-2',
        title: 'On Fire',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#F7971E', '#FFD200', '#FF416C', '🔥', 'SO LIT', 'ON FIRE!'),
        keywords: 'fire lit hot amazing'
      },
      {
        id: 'stk-vibe-3',
        title: 'Mind Blown',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#7F00FF', '#E100FF', '#00F2FE', '🤯', 'WAIT WHAT', 'MIND BLOWN'),
        keywords: 'mind blown shocked omg wow'
      },
      {
        id: 'stk-vibe-4',
        title: 'Lets Go',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#00B09B', '#96C93D', '#FFFFFF', '🚀', 'READY', "LET'S GOOO!"),
        keywords: 'lets go rocket hype launch'
      },
      {
        id: 'stk-vibe-5',
        title: 'Sending Love',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#FF758C', '#FF7EB3', '#FFF0F5', '🥰', 'FOR YOU', 'SENDING LOVE'),
        keywords: 'love heart cute hug'
      },
      {
        id: 'stk-vibe-6',
        title: 'Crying Laughing',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#00C6FF', '#0072FF', '#FFE000', '🤣', 'HAHAHA', 'DEAD 💀'),
        keywords: 'laugh lol rofl funny'
      },
      {
        id: 'stk-vibe-7',
        title: 'Boss Mode',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#141E30', '#243B55', '#00A884', '😎', 'VIP ONLY', 'BOSS MODE'),
        keywords: 'cool boss sunglasses'
      },
      {
        id: 'stk-vibe-8',
        title: 'Thank You',
        packId: 'vibe-reactions',
        url: createIllustratedSticker('#8E2DE2', '#4A00E0', '#FFD700', '🙏', 'GRATEFUL', 'THANK YOU!'),
        keywords: 'thank you thanks appreciate'
      }
    ]
  },
  {
    id: 'mochi-pets',
    name: 'Mochi Cat & Cozy Pets',
    author: 'Kawaii Pack',
    badge: 'Popular',
    icon: '🐱',
    stickers: [
      {
        id: 'stk-cat-1',
        title: 'Happy Kitty',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#FF9A9E', '#FECFEF', '#FF6B8B', '😻', 'PURRRR', 'SO HAPPY!'),
        keywords: 'cat kitty love happy'
      },
      {
        id: 'stk-cat-2',
        title: 'Shocked Cat',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#A18CD1', '#FBC2EB', '#FFFFFF', '🙀', 'MEOW?!', 'OMG SHOCKED'),
        keywords: 'cat shocked surprised omg'
      },
      {
        id: 'stk-cat-3',
        title: 'Cozy Sleep',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#667EEA', '#764BA2', '#F6D365', '😴', 'ZZZ...', 'SLEEPY VIBES'),
        keywords: 'sleep tired goodnight cozy'
      },
      {
        id: 'stk-cat-4',
        title: 'Puppy Eyes',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#F6D365', '#FDA085', '#FFFFFF', '🐶', 'PLEASE?', 'PUPPY EYES'),
        keywords: 'dog puppy cute please'
      },
      {
        id: 'stk-cat-5',
        title: 'Boba Panda',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#43E97B', '#38F9D7', '#111B21', '🐼', 'TREAT TIME', 'BOBA BUDDY'),
        keywords: 'panda boba cute snack'
      },
      {
        id: 'stk-cat-6',
        title: 'Magic Unicorn',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#FA709A', '#FEE140', '#FFFFFF', '🦄', 'SPARKLE', 'PURE MAGIC'),
        keywords: 'unicorn magic rainbow'
      },
      {
        id: 'stk-cat-7',
        title: 'Clever Fox',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#FF8008', '#FFC837', '#FFFFFF', '🦊', 'SMART', 'BIG BRAIN'),
        keywords: 'fox smart clever'
      },
      {
        id: 'stk-cat-8',
        title: 'Frog Sip',
        packId: 'mochi-pets',
        url: createIllustratedSticker('#11998E', '#38EF7D', '#FFE000', '🐸', 'SPILL IT', 'SIPPING TEA ☕'),
        keywords: 'frog tea meme gossip'
      }
    ]
  },
  {
    id: 'dev-squad',
    name: 'Dev & Engineering Pack',
    author: 'Tech Team',
    badge: 'Dev',
    icon: '💻',
    stickers: [
      {
        id: 'stk-dev-1',
        title: 'LGTM Approved',
        packId: 'dev-squad',
        url: createIllustratedSticker('#00A884', '#005C4B', '#D9FDD3', '👍', 'PR REVIEW', 'LGTM! SHIP IT'),
        keywords: 'lgtm approve ship it code'
      },
      {
        id: 'stk-dev-2',
        title: 'Coffee First',
        packId: 'dev-squad',
        url: createIllustratedSticker('#B79891', '#94716B', '#FFE4B5', '☕', '09:00 AM', 'COFFEE FIRST'),
        keywords: 'coffee morning caffeine'
      },
      {
        id: 'stk-dev-3',
        title: 'Encrypted E2EE',
        packId: 'dev-squad',
        url: createIllustratedSticker('#0F2027', '#2C5364', '#00A884', '🔒', 'AES-256', 'TOP SECRET'),
        keywords: 'encrypted lock security secret'
      },
      {
        id: 'stk-dev-4',
        title: 'Zero Bugs',
        packId: 'dev-squad',
        url: createIllustratedSticker('#4776E6', '#8E54E9', '#00F2FE', '✨', 'TESTS PASS', 'ZERO BUGS!'),
        keywords: 'bugs clean test pass'
      },
      {
        id: 'stk-dev-5',
        title: 'Deploying to Prod',
        packId: 'dev-squad',
        url: createIllustratedSticker('#FF512F', '#DD2476', '#FFE000', '🚀', 'FRIDAY 5PM', 'DEPLOYING!'),
        keywords: 'deploy production launch'
      },
      {
        id: 'stk-dev-6',
        title: 'AI Powered',
        packId: 'dev-squad',
        url: createIllustratedSticker('#4E54C8', '#8F94FB', '#FFFFFF', '🤖', 'CUSTOM AI', 'UNLIMITED CORE'),
        keywords: 'ai bot neural smart custom'
      }
    ]
  },
  {
    id: 'party-neon',
    name: 'Party & Celebrations',
    author: 'GlobalChat Events',
    badge: 'Festive',
    icon: '🎉',
    stickers: [
      {
        id: 'stk-party-1',
        title: 'Celebrate',
        packId: 'party-neon',
        url: createIllustratedSticker('#F857A6', '#FF5858', '#FFE000', '🎉', 'WOOHOO!', 'PARTY TIME'),
        keywords: 'party celebrate congrats'
      },
      {
        id: 'stk-party-2',
        title: 'Happy Birthday',
        packId: 'party-neon',
        url: createIllustratedSticker('#00C9FF', '#92FE9D', '#FF416C', '🎂', 'MAKE A WISH', 'HAPPY BDAY!'),
        keywords: 'birthday cake wish'
      },
      {
        id: 'stk-party-3',
        title: 'Cheers Toast',
        packId: 'party-neon',
        url: createIllustratedSticker('#F2994A', '#F2C94C', '#FFFFFF', '🥂', 'TO US', 'CHEERS!'),
        keywords: 'cheers toast drink celebrate'
      },
      {
        id: 'stk-party-4',
        title: 'Champion Trophy',
        packId: 'party-neon',
        url: createIllustratedSticker('#FFD700', '#FFA500', '#111B21', '🏆', 'NUMBER ONE', 'CHAMPION!'),
        keywords: 'trophy win winner gold'
      },
      {
        id: 'stk-party-5',
        title: 'Weekend Vibes',
        packId: 'party-neon',
        url: createIllustratedSticker('#4FACFE', '#00F2FE', '#FFE000', '🌴', 'OUT OF OFFICE', 'WEEKEND MODE'),
        keywords: 'weekend beach vacation chill'
      },
      {
        id: 'stk-party-6',
        title: 'Good Vibes Only',
        packId: 'party-neon',
        url: createIllustratedSticker('#B224EF', '#7579FF', '#00F2FE', '🌈', 'POSITIVE', 'GOOD VIBES'),
        keywords: 'good vibes rainbow peace'
      }
    ]
  },
  {
    id: 'gaming-arena',
    name: 'Gaming & Esports Squad',
    author: 'Pro Arena',
    badge: 'Gamer',
    icon: '🎮',
    stickers: [
      {
        id: 'stk-game-1',
        title: 'GG WP',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#6A11CB', '#2575FC', '#00F2FE', '🎮', 'VICTORY', 'GG WP!'),
        keywords: 'gg wp gaming win controller'
      },
      {
        id: 'stk-game-2',
        title: 'Clutch Play',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#FF0844', '#FFB199', '#FFE000', '🎯', '1V5 ACE', 'CLUTCH PLAY'),
        keywords: 'clutch ace target pro'
      },
      {
        id: 'stk-game-3',
        title: 'Level Up',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#11998E', '#38EF7D', '#FFFFFF', '⚡', '+999 XP', 'LEVEL UP!'),
        keywords: 'level up xp power'
      },
      {
        id: 'stk-game-4',
        title: 'King Crown',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#F7971E', '#FFD200', '#111B21', '👑', 'MVP', 'UNDISPUTED'),
        keywords: 'mvp king crown champion'
      },
      {
        id: 'stk-game-5',
        title: 'One More Match',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#20002C', '#CBB4D4', '#00A884', '🎧', '3:00 AM', '1 MORE GAME'),
        keywords: 'headset night gaming squad'
      },
      {
        id: 'stk-game-6',
        title: 'Rage Quit',
        packId: 'gaming-arena',
        url: createIllustratedSticker('#CB2D3E', '#EF473A', '#FFE000', '🤬', 'LAG!!', 'IM OUT'),
        keywords: 'rage lag mad gaming'
      }
    ]
  },
  {
    id: 'love-hearts',
    name: 'Love, Hugs & Wholesome',
    author: 'Sweetheart Studio',
    badge: 'Sweet',
    icon: '💖',
    stickers: [
      {
        id: 'stk-love-1',
        title: 'Big Hug',
        packId: 'love-hearts',
        url: createIllustratedSticker('#FF758C', '#FF7EB3', '#FFFFFF', '🤗', 'COME HERE', 'BIG HUG!'),
        keywords: 'hug warm love comfort'
      },
      {
        id: 'stk-love-2',
        title: 'Heart Hands',
        packId: 'love-hearts',
        url: createIllustratedSticker('#EC008C', '#FC6767', '#FFE000', '🫶', 'ALWAYS', 'LOVE YOU'),
        keywords: 'heart hands love forever'
      },
      {
        id: 'stk-love-3',
        title: 'Blowing Kiss',
        packId: 'love-hearts',
        url: createIllustratedSticker('#FF9A9E', '#FAD0C4', '#FF0844', '😘', 'XOXO', 'MWAH!'),
        keywords: 'kiss xoxo sweet'
      },
      {
        id: 'stk-love-4',
        title: 'You Shine',
        packId: 'love-hearts',
        url: createIllustratedSticker('#A18CD1', '#FBC2EB', '#FFE000', '🌟', 'PROUD OF U', 'YOU SHINE!'),
        keywords: 'star shine proud wholesome'
      },
      {
        id: 'stk-love-5',
        title: 'For You Rose',
        packId: 'love-hearts',
        url: createIllustratedSticker('#D31027', '#EA384D', '#FFFFFF', '🌹', 'SPECIAL', 'FOR YOU'),
        keywords: 'rose flower romantic'
      },
      {
        id: 'stk-love-6',
        title: 'Besties Forever',
        packId: 'love-hearts',
        url: createIllustratedSticker('#00B4DB', '#0083B0', '#FFE000', '💖', 'RIDE OR DIE', 'BESTIES!'),
        keywords: 'besties friends love'
      }
    ]
  }
];

export const GIF_CATALOG: GifItem[] = [
  {
    id: 'gif-1',
    title: 'Mind Blown Galaxy',
    category: 'omg',
    url: createAnimatedReactionGif('#4A00E0', '#8E2DE2', '🤯', '✨', 'MIND BLOWN!'),
    keywords: 'mind blown omg shocked wow galaxy'
  },
  {
    id: 'gif-2',
    title: 'Party Confetti Celebration',
    category: 'celebrate',
    url: createAnimatedReactionGif('#FF416C', '#FF4B2B', '🥳', '🎉', 'LET US CELEBRATE!'),
    keywords: 'party celebrate congrats confetti birthday'
  },
  {
    id: 'gif-3',
    title: 'ROFL Tears of Joy',
    category: 'lol',
    url: createAnimatedReactionGif('#0072FF', '#00C6FF', '🤣', '😂', 'LMAO TOO FUNNY!'),
    keywords: 'lol laugh funny rofl haha'
  },
  {
    id: 'gif-4',
    title: 'Sending Big Love',
    category: 'love',
    url: createAnimatedReactionGif('#FF758C', '#FF7EB3', '🥰', '💖', 'SENDING LOVE!'),
    keywords: 'love heart hug kiss cute'
  },
  {
    id: 'gif-5',
    title: 'Standing Ovation Applause',
    category: 'applause',
    url: createAnimatedReactionGif('#00A884', '#005C4B', '👏', '🌟', 'BRAVO! WELL DONE'),
    keywords: 'applause clap bravo congrats yes'
  },
  {
    id: 'gif-6',
    title: 'Rocket Launch Hype',
    category: 'trending',
    url: createAnimatedReactionGif('#141E30', '#243B55', '🚀', '🔥', 'TO THE MOON!'),
    keywords: 'rocket launch trending hype fire'
  },
  {
    id: 'gif-7',
    title: '100 Percent Approved',
    category: 'trending',
    url: createAnimatedReactionGif('#11998E', '#38EF7D', '💯', '✅', '100% APPROVED!'),
    keywords: '100 approve yes deal trending'
  },
  {
    id: 'gif-8',
    title: 'Popcorn Drama Time',
    category: 'lol',
    url: createAnimatedReactionGif('#F7971E', '#FFD200', '🍿', '👀', 'HERE FOR THE COMMENTS'),
    keywords: 'popcorn drama watching lol funny'
  },
  {
    id: 'gif-9',
    title: 'Cozy Cat Vibes',
    category: 'vibes',
    url: createAnimatedReactionGif('#834D9B', '#D04ED6', '🐱', '🎵', 'VIBING ALL DAY'),
    keywords: 'cat music chill vibes cute'
  },
  {
    id: 'gif-10',
    title: 'Coffee Power Up',
    category: 'vibes',
    url: createAnimatedReactionGif('#3E1E04', '#8E562E', '☕', '⚡', 'CAFFEINE LOADED'),
    keywords: 'coffee energy morning work vibes'
  },
  {
    id: 'gif-11',
    title: 'Thumbs Up Deal',
    category: 'applause',
    url: createAnimatedReactionGif('#0052D4', '#4364F7', '👍', '✨', 'SOUNDS LIKE A PLAN!'),
    keywords: 'thumbs up yes ok great applause'
  },
  {
    id: 'gif-12',
    title: 'Shocked Screaming OMG',
    category: 'omg',
    url: createAnimatedReactionGif('#CB2D3E', '#EF473A', '😱', '❗', 'NO WAY! SERIOUSLY?!'),
    keywords: 'omg shocked no way Plot twist'
  },
  {
    id: 'gif-13',
    title: 'Cheers Weekend Toast',
    category: 'celebrate',
    url: createAnimatedReactionGif('#F2994A', '#F2C94C', '🥂', '✨', 'CHEERS TO THAT!'),
    keywords: 'cheers toast party celebrate'
  },
  {
    id: 'gif-14',
    title: 'Heart Hands Grateful',
    category: 'love',
    url: createAnimatedReactionGif('#EC008C', '#FC6767', '🫶', '💕', 'YOU ARE THE BEST!'),
    keywords: 'heart hands love thank you'
  }
];

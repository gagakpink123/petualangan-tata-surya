export type SoundProfile =
  | 'warm-sun'
  | 'marimba'
  | 'kalimba'
  | 'earth-chime'
  | 'alien-bip'
  | 'whoosh'
  | 'astro-boing'
  | 'galaxy-harp';

export interface CelestialItem {
  id: string;
  name: string;
  category: string;
  color: string;
  radius: number;
  hitRadius: number;
  orbitRadius: number;
  orbitSpeed: number;
  rotSpeed: number;
  parentId?: string;
  soundProfile: SoundProfile;
  bounceLine: string;
  quizHint: string;
  intro: string;
  facts: string[];
}

export const CELESTIAL_DATA: CelestialItem[] = [
  {
    id: 'sun',
    name: 'Matahari',
    category: 'Bintang Pusat',
    color: '#F59E0B',
    radius: 4.8,
    hitRadius: 5.5,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0.0014,
    soundProfile: 'warm-sun',
    bounceLine: 'Ciilukba! Hangatnya cahaya Matahari!',
    quizHint:
      'Aku bintang raksasa berwarna emas hangat yang bersinar terang di tengah Tata Surya!',
    intro:
      'Halo! Aku Matahari! Aku adalah bintang raksasa berwarna emas hangat yang menyinari semua planet di Tata Surya.',
    facts: [
      'Matahari sangat besar! Lebih dari satu juta Bumi bisa masuk ke dalam perut Matahari.',
      'Permukaanku bergolak seperti butiran emas panas dan kadang punya bintik-bintik gelap kecil bernama bintik matahari.',
      'Cahaya Matahari membantu bunga mekar, menghangatkan tubuh kita, dan membuat siang hari jadi terang benderang.',
    ],
  },
  {
    id: 'mercury',
    name: 'Merkurius',
    category: 'Planet Pertama',
    color: '#8E8D8A',
    radius: 1.05,
    hitRadius: 1.9,
    orbitRadius: 8.5,
    orbitSpeed: 0.0024,
    rotSpeed: 0.003,
    soundProfile: 'kalimba',
    bounceLine: 'Tuk-tuk! Merkurius melompat cepat!',
    quizHint:
      'Aku planet terkecil berwarna abu-abu penuh kawah yang berlari paling dekat dengan Matahari!',
    intro:
      'Hai! Aku Merkurius! Aku planet berbatu berwarna abu-abu perak yang paling kecil dan paling dekat dengan Matahari.',
    facts: [
      'Wajahku penuh kawah bulat seperti mangkuk batu karena sering tertabrak batuan luar angkasa sejak dulu.',
      'Aku berlari mengelilingi Matahari paling cepat di antara semua teman planetku!',
      'Di siang hari aku sangat panas karena dekat Matahari, tapi saat malam tiba aku jadi dingin sekali.',
    ],
  },
  {
    id: 'venus',
    name: 'Venus',
    category: 'Planet Kedua',
    color: '#E0A958',
    radius: 1.45,
    hitRadius: 2.1,
    orbitRadius: 12.2,
    orbitSpeed: 0.0019,
    rotSpeed: -0.0022,
    soundProfile: 'marimba',
    bounceLine: 'Pluk! Awan lembut Venus bergoyang!',
    quizHint:
      'Aku planet kembaran Bumi yang diselimuti awan tebal berwarna krem keemasan!',
    intro:
      'Halo! Aku Venus! Aku diselimuti awan tebal berwarna krem keemasan dan bersinar paling terang seperti bintang kejora.',
    facts: [
      'Selimut awanku yang tebal berwarna krem keemasan memerangkap panas sehingga aku menjadi planet paling panas!',
      'Ukuran tubuhku hampir sama besar dengan Bumi, jadi kami sering disebut planet kembar!',
      'Aku berputar ke arah yang berlawanan dengan planet-planet lain, unik sekali ya!',
    ],
  },
  {
    id: 'earth',
    name: 'Bumi',
    category: 'Planet Ketiga',
    color: '#0284C7',
    radius: 1.6,
    hitRadius: 2.3,
    orbitRadius: 16.5,
    orbitSpeed: 0.0015,
    rotSpeed: 0.0035,
    soundProfile: 'earth-chime',
    bounceLine: 'Hore! Ini Bumi rumah kita bersama!',
    quizHint:
      'Aku planet biru-hijau dengan awan putih tempat tinggal kita semua, hewan lucu, dan bunga-bunga!',
    intro:
      'Halo sahabat kecil! Aku Bumi, rumah kita semua yang punya lautan biru, benua hijau, dan awan putih.',
    facts: [
      'Sebagian besar tubuhku tertutup air laut biru yang luas, tempat ikan dan paus berenang.',
      'Aku punya benua hijau, gurun pasir keemasan, dan topi salju putih di kutub utara serta selatan.',
      'Aku punya selimut udara segar sehingga manusia, kucing, burung, dan pohon bisa bernapas dengan nyaman.',
    ],
  },
  {
    id: 'moon',
    name: 'Bulan',
    category: 'Satelit Bumi',
    color: '#94A3B8',
    radius: 0.72,
    hitRadius: 1.65,
    orbitRadius: 2.9,
    orbitSpeed: 0.0055,
    rotSpeed: 0.004,
    parentId: 'earth',
    soundProfile: 'kalimba',
    bounceLine: 'Ting-ting! Bulan tersenyum manis!',
    quizHint:
      'Aku sahabat setia Bumi berwarna abu-abu perak yang menemanimu di malam hari!',
    intro:
      'Hai! Aku Bulan! Aku batuan bulat berwarna abu-abu perak yang selalu menemani Bumi berkeliling.',
    facts: [
      'Bercak-bercak abu-abu gelap di wajahku adalah dataran batu basal luas yang disebut lautan bulan.',
      'Aku tidak punya cahaya sendiri, sinarku adalah pantulan cahaya hangat dari Matahari.',
      'Astronot pernah berkunjung dan meninggalkan jejak kaki di atas debu abu-abuku yang halus!',
    ],
  },
  {
    id: 'mars',
    name: 'Mars',
    category: 'Planet Keempat',
    color: '#DC2626',
    radius: 1.25,
    hitRadius: 2.0,
    orbitRadius: 21.2,
    orbitSpeed: 0.0012,
    rotSpeed: 0.0032,
    soundProfile: 'marimba',
    bounceLine: 'Boing! Mars si Planet Merah memantul!',
    quizHint:
      'Aku dijuluki Si Planet Merah karena tanah dan pasirku berwarna merah karat!',
    intro:
      'Halo! Aku Mars, si Planet Merah! Tanah dan pasirku berwarna merah karat karena mengandung besi.',
    facts: [
      'Aku punya gunung berapi paling tinggi di seluruh Tata Surya, namanya Gunung Olympus!',
      'Di Mars ada robot-robot penjelajah pintar yang berjalan-jalan mengambil foto batuan merah.',
      'Sama seperti Bumi, aku juga punya topi es putih di kutub utara dan selatanku.',
    ],
  },
  {
    id: 'asteroid',
    name: 'Sabuk Asteroid',
    category: 'Batu Antariksa',
    color: '#92400E',
    radius: 1.05,
    hitRadius: 1.85,
    orbitRadius: 23.8,
    orbitSpeed: 0.001,
    rotSpeed: 0.0035,
    soundProfile: 'kalimba',
    bounceLine: 'Klok-klok! Batu antariksa menari!',
    quizHint:
      'Kami kumpulan batu-batu antariksa berbatu abu-abu kecokelatan di antara planet Mars dan Jupiter!',
    intro:
      'Halo! Kami Sabuk Asteroid! Kami adalah kumpulan batu-batu luar angkasa yang mengelilingi Matahari di antara Mars dan Jupiter.',
    facts: [
      'Sabuk Asteroid tinggal di jalur khusus yang terletak di antara planet Mars dan raksasa Jupiter!',
      'Bentuk kami berbenjol-benjol seperti kentang berbatu dan penuh kawah kecil.',
      'Asteroid paling besar di sabuk kami bernama Ceres, saking besarnya ia juga disebut planet kerdil!',
    ],
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    category: 'Planet Kelima',
    color: '#D97706',
    radius: 2.85,
    hitRadius: 3.3,
    orbitRadius: 28.0,
    orbitSpeed: 0.00088,
    rotSpeed: 0.0048,
    soundProfile: 'warm-sun',
    bounceLine: 'Bum-bum! Raksasa Jupiter yang ramah!',
    quizHint:
      'Aku planet raksasa terbesar dengan garis awan krem-cokelat dan Bintik Merah Besar!',
    intro:
      'Waaah, halo! Aku Jupiter, planet paling besar di Tata Surya dengan garis-garis awan krem dan cokelat karamel!',
    facts: [
      'Aku memiliki Bintik Merah Besar yang sebenarnya adalah badai angin berputar raksasa selama ratusan tahun!',
      'Tubuhku terbuat dari gas yang lembut, jadi tidak ada tanah keras untuk dipijak.',
      'Aku punya puluhan bulan yang menari mengelilingiku seperti keluarga besar.',
    ],
  },
  {
    id: 'saturn',
    name: 'Saturnus',
    category: 'Planet Keenam',
    color: '#F59E0B',
    radius: 2.35,
    hitRadius: 3.4,
    orbitRadius: 36.0,
    orbitSpeed: 0.00068,
    rotSpeed: 0.0042,
    soundProfile: 'earth-chime',
    bounceLine: 'Tring! Cincin Saturnus berkilauan!',
    quizHint:
      'Aku planet kuning keemasan lembut yang memakai cincin es berlapis-lapis di pinggangku!',
    intro:
      'Hai! Aku Saturnus! Lihat deh, aku memakai cincin es dan debu keemasan yang megah di sekeliling tubuhku.',
    facts: [
      'Cincinku terbuat dari jutaan potongan es dan batu berkilau yang tersusun berlapis-lapis dengan celah indah di tengahnya.',
      'Meskipun tubuhku sangat besar, aku sangat ringan seperti bola pelampung raksasa!',
      'Aku adalah planet terbesar kedua setelah sahabatku Jupiter.',
    ],
  },
  {
    id: 'uranus',
    name: 'Uranus',
    category: 'Planet Ketujuh',
    color: '#06B6D4',
    radius: 1.85,
    hitRadius: 2.6,
    orbitRadius: 43.2,
    orbitSpeed: 0.00052,
    rotSpeed: 0.0036,
    soundProfile: 'galaxy-harp',
    bounceLine: 'Wiii! Uranus berputar miring lucu!',
    quizHint:
      'Aku planet es berwarna biru-toska muda yang berputar miring seperti bola menggelinding!',
    intro:
      'Halo! Aku Uranus! Warnaku biru-toska sejuk seperti es dan aku suka berputar miring ke samping!',
    facts: [
      'Aku berputar miring hampir sembilan puluh derajat seperti bola yang sedang menggelinding di lantai!',
      'Warnaku biru-toska lembut karena ada gas metana dingin di lapisan awanku.',
      'Aku juga punya cincin tipis keperakan yang berdiri tegak mengelilingi tubuhku.',
    ],
  },
  {
    id: 'neptune',
    name: 'Neptunus',
    category: 'Planet Kedelapan',
    color: '#1D4ED8',
    radius: 1.8,
    hitRadius: 2.5,
    orbitRadius: 49.8,
    orbitSpeed: 0.00042,
    rotSpeed: 0.0036,
    soundProfile: 'galaxy-harp',
    bounceLine: 'Fiuuu! Angin biru Neptunus bernyanyi!',
    quizHint:
      'Aku planet es berwarna biru tua kobalt yang letaknya paling jauh dari Matahari!',
    intro:
      'Halo! Aku Neptunus! Aku planet biru kobalt yang tinggal paling jauh dari Matahari.',
    facts: [
      'Karena sangat jauh dari Matahari, udaraku sangat dingin dan angin bertiup paling kencang di Tata Surya.',
      'Warnaku biru tua cerah dengan goresan awan es putih tipis yang melesat cepat.',
      'Aku butuh waktu sangat lama untuk berkeliling satu putaran penuh mengitari Matahari.',
    ],
  },
  {
    id: 'pluto',
    name: 'Pluto',
    category: 'Planet Kerdil',
    color: '#B45309',
    radius: 0.85,
    hitRadius: 1.75,
    orbitRadius: 55.8,
    orbitSpeed: 0.00034,
    rotSpeed: 0.0026,
    soundProfile: 'kalimba',
    bounceLine: 'Cup! Pluto si kecil punya bentuk hati!',
    quizHint:
      'Aku planet kerdil mungil berwarna cokelat karamel yang punya dataran es berbentuk hati di perutku!',
    intro:
      'Hai! Aku Pluto! Aku planet kerdil mungil yang punya dataran es krem berbentuk hati di permukaan tubuhku!',
    facts: [
      'Di permukaan esku ada dataran luas berwarna krem cerah berbentuk hati bernama Tombaugh Regio.',
      'Di dekat bagian bawahku juga ada sabuk gelap berwarna cokelat tua yang unik.',
      'Aku tinggal jauh di ujung Tata Surya bersama teman-teman es kecil lainnya.',
    ],
  },
  {
    id: 'astronaut',
    name: 'Astronot Cilik',
    category: 'Penjelajah Angkasa',
    color: '#F97316',
    radius: 0.5,
    hitRadius: 1.7,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0,
    soundProfile: 'astro-boing',
    bounceLine: 'Dadah! Astronot Cilik melambai ceria!',
    quizHint:
      'Aku penjelajah berani berbaju putih-oranye antariksa yang melayang melambai di dekat Bumi!',
    intro:
      'Halo teman! Aku Astronot Cilik! Aku melayang di luar angkasa memakai baju antariksa putih hangat.',
    facts: [
      'Di luar angkasa tidak ada udara, jadi astronot memakai helm kaca dan ransel oksigen untuk bernapas.',
      'Karena tidak ada gravitasi yang menarik ke bawah, aku bisa melayang bebas seperti terbang!',
      'Baju antariksa putih melindungiku dari panas Matahari dan dinginnya ruang angkasa.',
    ],
  },
  {
    id: 'satellite',
    name: 'Satelit',
    category: 'Satelit Buatan Bumi',
    color: '#F59E0B',
    radius: 0.5,
    hitRadius: 1.7,
    orbitRadius: 3.65,
    orbitSpeed: 0.0042,
    rotSpeed: 0.003,
    parentId: 'earth',
    soundProfile: 'alien-bip',
    bounceLine: 'Bip-bip-bip! Sinyal ceria terkirim!',
    quizHint:
      'Aku robot pintar berlapis emas dengan sayap panel surya biru yang mengorbit sejajar dengan Bulan!',
    intro:
      'Bip-bip! Aku Satelit! Aku mengorbit sejajar dengan Bulan mengelilingi Bumi membantu mengirim sinyal.',
    facts: [
      'Aku mengorbit Bumi pada bidang yang sejajar dengan sahabatku Bulan tanpa pernah bertabrakan!',
      'Sayap panel surya biruku menangkap cahaya Matahari untuk diubah menjadi tenaga listrik.',
      'Berkat satelit, ayah dan ibu bisa melihat peta jalan dan prakiraan hujan di ponsel.',
    ],
  },
  {
    id: 'comet',
    name: 'Komet Es',
    category: 'Benda Langit',
    color: '#0EA5E9',
    radius: 0.55,
    hitRadius: 1.9,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0,
    soundProfile: 'whoosh',
    bounceLine: 'Wuuush! Komet Es berkilau dingin!',
    quizHint:
      'Aku bola salju berbatu angkasa yang punya ekor cahaya biru dan emas panjang berkilau!',
    intro:
      'Wuuush! Aku Komet! Aku bola es dan debu antariksa yang punya ekor cahaya panjang cantik!',
    facts: [
      'Setiap kali aku terbang mendekati Matahari, es di tubuhku menguap dan membentuk ekor biru serta ekor debu emas.',
      'Ekor cahayaku selalu menunjuk menjauh dari Matahari karena tertiup angin surya!',
      'Aku berkeliling melewati planet-planet dari tepi Tata Surya yang sangat dingin.',
    ],
  },
  {
    id: 'meteor',
    name: 'Meteor',
    category: 'Batu Meteoroid',
    color: '#F97316',
    radius: 0.58,
    hitRadius: 1.9,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0,
    soundProfile: 'whoosh',
    bounceLine: 'Syuuut! Meteor melesat hangat!',
    quizHint:
      'Aku batu antariksa berapi oranye keemasan yang melesat di orbit lonjong dengan ekor cahaya di belakang kepalaku!',
    intro:
      'Wuuush! Aku Meteor! Aku batu luar angkasa yang meluncur mengelilingi Matahari di lintasan orbit lonjong dengan ekor cahaya di belakang kepalaku!',
    facts: [
      'Ekor cahayaku selalu membentang tepat di belakang kepalaku mengikuti arah lintasan terbangku!',
      'Saat aku melintas paling dekat dengan Matahari, tarikannya membuatku meluncur lebih cepat di jalur orbitku.',
      'Ketika remah-remah meteoroid masuk ke udara Bumi, mereka menyala terang dan sering disebut bintang jatuh!',
    ],
  },
  {
    id: 'ufo',
    name: 'Pesawat UFO',
    category: 'Tamu Antariksa',
    color: '#7C3AED',
    radius: 0.5,
    hitRadius: 2.0,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0,
    soundProfile: 'alien-bip',
    bounceLine: 'Wiiiuuu! Alien hijau melambai!',
    quizHint:
      'Aku piring terbang ungu lucu dengan pilot hijau yang suka berpindah-pindah tempat secara acak!',
    intro:
      'Wiiiuuu! Aku Pesawat UFO! Aku suka melesat berpindah-pindah tempat menjelajahi sudut Tata Surya!',
    facts: [
      'Pesawat UFO-ku bisa meluncur zig-zag dan berpindah dari satu planet ke planet lain dengan cepat!',
      'Di dalam kubah kaca beningku ada sahabat alien hijau kecil yang ramah dan suka melambai.',
      'Lampu-lampu kecil di pinggir piring terbangku berkedip menerangi gelapnya angkasa.',
    ],
  },
  {
    id: 'galaxy',
    name: 'Galaksi Bima Sakti',
    category: 'Rumah Tata Surya',
    color: '#F59E0B',
    radius: 6.5,
    hitRadius: 7.5,
    orbitRadius: 0,
    orbitSpeed: 0,
    rotSpeed: 0,
    soundProfile: 'galaxy-harp',
    bounceLine: 'Kling! Miliaran bintang bernyanyi!',
    quizHint:
      'Aku pusaran raksasa berisi miliaran bintang berkilau, dan Tata Surya kita tinggal di salah satu lengan spiralku!',
    intro:
      'Selamat datang di Galaksi Bima Sakti! Tata Surya kita tinggal di salah satu lengan spiralku yang indah.',
    facts: [
      'Tata Surya kita tidak berada di tengah galaksi, melainkan tinggal di lengan spiral bernama Lengan Orion!',
      'Bagian tengah Galaksi Bima Sakti bersinar hangat keemasan karena dipenuhi jutaan bintang rapat.',
      'Galaksi Bima Sakti berbentuk pusaran raksasa yang berputar perlahan di alam semesta.',
    ],
  },
];

export const CELESTIAL_MAP: ReadonlyMap<string, CelestialItem> = new Map(
  CELESTIAL_DATA.map((item) => [item.id, item])
);

import type { Lang } from '../domain/types';
import { fold } from '../domain/voice';
import { translate, type StringKey } from '../i18n/strings';

/**
 * Milo's help guide. It answers questions on its own when the AI assistant is
 * offline, and it is the reference the AI assistant answers from.
 *
 * `strong` and `weak` are word stems that point at a topic: a stem matches
 * any word that starts with it ("yazici" matches "yazıcım"), and a stem with a
 * space matches that phrase. Write them folded: lower case, no accents.
 */
export interface HelpTopic {
  id: string;
  title: Record<Lang, string>;
  body: Record<Lang, string>;
  strong: string[];
  weak?: string[];
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'print',
    title: { en: 'Printing a label', tr: 'Etiket yazdırma' },
    body: {
      en: '1. On **Labels**, tap a category (or search), then the product.\n2. Check **Stored** and **How many?**\n3. Tap **Print**.\nThe use-by date, allergens and your initials are filled in for you. Labels always print in English.',
      tr: '1. **Etiketler** ekranında bir kategoriye dokunun (ya da arayın), sonra ürüne dokunun.\n2. **Saklama** ve **Kaç tane?** seçimlerini kontrol edin.\n3. **Yazdır**’a dokunun.\nSKT, alerjenler ve baş harfleriniz otomatik gelir. Etiketler her zaman İngilizce basılır.',
    },
    strong: ['how do i print', 'how to print', 'print a label', 'nasil yazdir', 'etiket yazdir', 'etiket bas', 'nasil bas'],
    weak: ['print', 'label', 'etiket', 'yazdir', 'bas'],
  },
  {
    id: 'reprint',
    title: { en: 'Reprinting a label', tr: 'Etiketi tekrar yazdırma' },
    body: {
      en: 'Open **History**, tap the label, then **Reprint**. A reprint is an exact copy with the same use-by: reprinting never extends the date.\nOnce the use-by has passed, reprinting is blocked. Bin the food, or make a fresh batch and print a new label.',
      tr: '**Bugün** sekmesini açın, etikete dokunun, sonra **Tekrar yazdır**’a dokunun. Tekrar yazdırılan etiket birebir kopyadır, SKT aynı kalır: tekrar yazdırmak tarihi asla uzatmaz.\nSKT geçtikten sonra tekrar yazdırma kapanır. Ürünü atın ya da yeni parti hazırlayıp yeni etiket yazdırın.',
    },
    strong: ['reprint', 'again', 'another', 'copy', 'tekrar', 'yeniden', 'kopya', 'extend', 'uzat'],
    weak: ['lost', 'fell', 'damaged', 'kayboldu', 'dustu'],
  },
  {
    id: 'today',
    title: { en: 'Expiry alerts and checking them off', tr: 'SKT uyarıları ve kontrol etme' },
    body: {
      en: '**History** sorts labels by date: Expired · check and bin, Use today, Use by tomorrow, Later. Tap a colour tile to see just that group. The red number on the History button counts what’s expired or due today.\nChecked and binned something? Tap **✓** on its row: it moves to **Checked today** and leaves the alerts. Tapped by mistake? Tap **Undo**, or open the label and choose **Put back on the alert list**.',
      tr: '**Geçmiş** etiketleri tarihe göre sıralar: Süresi geçti · kontrol edip atın, Bugün kullanın, Yarına kadar kullanın, Daha sonra. Yalnızca bir grubu görmek için renkli kutuya dokunun. Geçmiş düğmesindeki kırmızı sayı, süresi geçen ve bugün biten etiketleri gösterir.\nKontrol edip attınız mı? Satırdaki **✓**’ye dokunun: **Bugün kontrol edilen** bölümüne geçer ve uyarılardan çıkar. Yanlışlıkla mı dokundunuz? **Geri al**’a dokunun ya da etiketi açıp **Uyarı listesine geri koy**’u seçin.',
    },
    strong: ['expired', 'expiring', 'alert', 'checked', 'resolve', 'clear', 'bin', 'passed', 'past its', 'past the', 'out of date', 'gecmis', 'gecti', 'badge', 'red number', 'suresi gec', 'uyari', 'kontrol edildi', 'kontrol et', 'kaldir', 'kirmizi', 'atin', 'atti'],
    weak: ['today', 'bugun', 'check', 'tick', 'kontrol'],
  },
  {
    id: 'useby',
    title: { en: 'How the use-by date is worked out', tr: 'SKT nasıl hesaplanır' },
    body: {
      en: 'From the product’s shelf life for the storage you pick, counted from the prep time. A manager sets shelf lives in **Settings → Products**, from your kitchen’s approved food safety procedures.\nIn **Settings → Label settings → Use-by time** a manager chooses whether it ends at the prep time or at 23:59 that day. Dry goods can print **Best before** instead.',
      tr: 'Seçtiğiniz saklama türü için ürünün raf ömrüne göre, hazırlama saatinden itibaren hesaplanır. Raf ömürlerini bir yönetici, mutfağınızın onaylı gıda güvenliği prosedürlerine göre **Ayarlar → Ürünler** bölümünde girer.\n**Ayarlar → Etiket ayarları → SKT saati** ile yönetici, sürenin hazırlama saatinde mi yoksa o gün 23:59’da mı biteceğini seçer. Kuru ürünlerde bunun yerine **TETT** basılabilir.',
    },
    strong: ['use by', 'useby', 'shelf life', 'expiry date', 'best before', 'skt', 'tett', 'raf omru', 'son kullanma', 'hesapla', 'how long'],
    weak: ['date', 'tarih', 'ne kadar', 'days', 'gun'],
  },
  {
    id: 'printer-faults',
    title: { en: 'When the printer stops', tr: 'Yazıcı durduğunda' },
    body: {
      en: '- **Out of labels**: load a new roll. Waiting labels carry on by themselves.\n- **Lid open**: close it and Milo carries on.\n- **Not connected** or **Reconnecting**: keep the printer on and close by. Labels wait in the queue and print once it’s back.\n- **Not printed**: nothing reached the printer, so it’s safe to try again.\n- **Check printer**: it stopped mid-label. Look at the printer before reprinting so you don’t end up with doubles.\nStill stuck? Chat with the Milo team.',
      tr: '- **Etiket bitti**: yeni rulo takın. Bekleyen etiketler kendiliğinden devam eder.\n- **Kapak açık**: kapağı kapatın, Milo devam eder.\n- **Bağlı değil** ya da **Yeniden bağlanıyor**: yazıcıyı açık ve yakında tutun. Etiketler kuyrukta bekler, bağlantı gelince basılır.\n- **Basılmadı**: yazıcıya hiçbir şey ulaşmadı, tekrar denemek güvenli.\n- **Yazıcıyı kontrol et**: baskı yarıda kesildi. Çift etiket olmasın diye tekrar yazdırmadan önce yazıcıya bakın.\nHâlâ olmuyor mu? Milo ekibiyle sohbet edin.',
    },
    strong: ['out of labels', 'out of paper', 'roll', 'lid', 'not printing', 'stopped', 'stuck', 'queue', 'jam', 'not working', 'doesnt print', 'wont print', 'rulo', 'kapak', 'etiket bitti', 'basmiyor', 'yazdirmiyor', 'calismiyor', 'kuyruk', 'takildi', 'durdu', 'basilmadi', 'not connected', 'disconnect', 'reconnect', 'bagli degil'],
    weak: ['printer', 'yazici', 'paper', 'kagit', 'error', 'hata', 'broken', 'bozuk'],
  },
  {
    id: 'printer-connect',
    title: { en: 'Connecting the printer', tr: 'Yazıcıyı bağlama' },
    body: {
      en: 'Open the **Printer** tab.\n- **Connect a Zebra printer**: Bluetooth LE, ZD411d and Link-OS models, in Chrome on Android or a computer.\n- No printer with you? **Use the demo printer**: it works the same on screen.\nOn iPhone, real printing needs the Milo app, because Safari can’t reach Bluetooth printers.',
      tr: '**Yazıcı** sekmesini açın.\n- **Zebra yazıcı bağla**: Bluetooth LE, ZD411d ve Link-OS modelleri; Android’de ya da bilgisayarda Chrome ile.\n- Yanınızda yazıcı yok mu? **Demo yazıcıyı kullan**: ekranda aynı şekilde çalışır.\niPhone’da gerçek baskı için Milo uygulaması gerekir, çünkü Safari Bluetooth yazıcılara bağlanamaz.',
    },
    strong: ['connect', 'pair', 'bluetooth', 'zebra', 'zd411', 'iphone', 'bagla', 'baglan', 'eslestir'],
    weak: ['printer', 'yazici', 'setup', 'kurulum'],
  },
  {
    id: 'label-size',
    title: { en: 'Label sizes', tr: 'Etiket boyutları' },
    body: {
      en: 'A manager picks the roll once, in **Settings → Label settings → Label size**: 40×30 mm (standard), 30×30, 30×25 (smallest) or 50×50 (most room). It’s saved, and everyone prints on that size until a manager changes it. The Printer screen shows which size is set.\nIf a dish’s allergens don’t fit, Milo never prints them cut short: it names a size they fit on, and a manager can switch to it. A manager can also turn allergens on labels on or off in **Settings → Label settings**.',
      tr: 'Ruloyu bir yönetici bir kez seçer: **Ayarlar → Etiket ayarları → Etiket boyutu**: 40×30 mm (standart), 30×30, 30×25 (en küçük) ya da 50×50 (en geniş). Seçim kaydedilir ve bir yönetici değiştirene kadar herkes bu boyutta basar. Yazıcı ekranında hangi boyutun seçili olduğu görünür.\nBir yemeğin alerjenleri sığmazsa Milo onları asla kesik basmaz: sığacakları boyutu söyler, bir yönetici o boyuta geçebilir. Yönetici **Ayarlar → Etiket ayarları** bölümünden etikette alerjenleri de açıp kapatabilir.',
    },
    strong: ['label size', 'size', 'mm', '40x30', '30x25', '50x50', 'too small', 'dont fit', 'cut short', 'boyut', 'sigmiyor', 'kesik', 'kucuk'],
  },
  {
    id: 'allergens',
    title: { en: 'Allergens', tr: 'Alerjenler' },
    body: {
      en: 'Each product answers all 14 UK allergens as **Contains** or **Free**; nothing is left blank. A manager sets them in **Settings → Products**.\nLabels print the product’s allergens, and **Made from…** carries every ingredient’s allergens over.\nBefore telling a guest a dish is safe, check the product record and your allergen matrix.',
      tr: 'Her ürün Birleşik Krallık’taki 14 alerjenin hepsi için **İçerir** ya da **Yok** olarak işaretlenir; boş bırakılan yoktur. Bunları yönetici **Ayarlar → Ürünler** bölümünde girer.\nEtiketler ürünün alerjenlerini basar; **Nelerden yapıldı?** her malzemenin alerjenlerini de aktarır.\nMisafire bir yemeğin güvenli olduğunu söylemeden önce ürün kaydını ve alerjen tablonuzu kontrol edin.',
    },
    strong: ['allergen', 'allergy', 'allergic', 'gluten', 'nut', 'peanut', 'sesame', 'milk', 'dairy', 'egg', 'soya', 'celery', 'mustard', 'fish', 'shellfish', 'sulphite', 'alerj', 'fistik', 'susam', 'sut', 'yumurta', 'kereviz', 'hardal', 'balik'],
  },
  {
    id: 'products',
    title: { en: 'Adding or changing products', tr: 'Ürün ekleme ve değiştirme' },
    body: {
      en: 'Managers only: **Settings → Products → Add**, or tap a product to change it. Set the English name (what prints), an optional Turkish name, category, picture or photo, where it’s kept (Chiller, Frozen or Dry Store) with a shelf life for each, the date type, all 14 allergens and voice nicknames.\nEvery change goes in the **Change log**.',
      tr: 'Yalnızca yöneticiler: **Ayarlar → Ürünler → Ekle**, ya da değiştirmek için ürüne dokunun. İngilizce adı (etikette basılan), isteğe bağlı Türkçe adı, kategoriyi, resmi ya da fotoğrafı, nerede saklandığını (Soğutucu, Donmuş ya da Kuru depo) ve her biri için raf ömrünü, tarih türünü, 14 alerjenin hepsini ve sesli takma adları girin.\nHer değişiklik **Değişiklik kaydı**’na yazılır.',
    },
    strong: ['add a product', 'new product', 'add product', 'edit product', 'change product', 'missing product', 'not in the list', 'urun ekle', 'yeni urun', 'urunu degistir', 'urun yok', 'listede yok'],
    weak: ['product', 'urun', 'menu', 'dish', 'yemek'],
  },
  {
    id: 'categories',
    title: { en: 'Categories', tr: 'Kategoriler' },
    body: {
      en: 'Use **Settings → Categories**, or **New category** in the product editor. Only managers can add, rename or delete categories, so staff are asked for a manager PIN.\nA category that still has products can’t be deleted: move them to another category first.',
      tr: '**Ayarlar → Kategoriler** bölümünü ya da ürün düzenleyicideki **Yeni kategori**’yi kullanın. Kategori eklemek, adını değiştirmek ve silmek yalnızca yöneticilere açıktır; personelden yönetici PIN’i istenir.\nİçinde ürün olan bir kategori silinemez: önce ürünleri başka kategoriye taşıyın.',
    },
    strong: ['category', 'categories', 'kategori'],
  },
  {
    id: 'staff',
    title: { en: 'Team, PINs and roles', tr: 'Ekip, PIN ve roller' },
    body: {
      en: 'Staff tap their name to log in; managers also enter their 4-digit PIN. Everyone’s initials go on every label they print. Roles are Kitchen, Bar or Manager.\nManagers add people, change PINs and can ask staff for a PIN too, in **Settings → Team**. Handing the phone over? **Settings → Switch user**. Forgotten PIN: ask a manager to set a new one.',
      tr: 'Personel adına dokunarak giriş yapar; yöneticiler 4 haneli PIN’ini de girer. Herkesin baş harfleri yazdırdığı her etikette olur. Roller: Mutfak, Bar ya da Yönetici.\nYöneticiler **Ayarlar → Ekip** bölümünden kişi ekler, PIN değiştirir ve isterse personelden de PIN ister. Telefonu devrediyor musunuz? **Ayarlar → Kullanıcı değiştir**. PIN’inizi mi unuttunuz? Bir yöneticiden yenisini isteyin.',
    },
    strong: ['pin', 'password', 'log in', 'login', 'log out', 'logout', 'switch user', 'initials', 'staff', 'team member', 'new starter', 'role', 'manager', 'sifre', 'giris', 'cikis', 'kullanici degis', 'bas harf', 'personel', 'ekip', 'yonetici'],
  },
  {
    id: 'workspace',
    title: { en: 'Kitchen and Bar', tr: 'Mutfak ve Bar' },
    body: {
      en: 'Kitchen and Bar each have their own products, labels and colours. Staff see the workspace their role allows. Managers switch by tapping the Kitchen/Bar badge at the top of **Labels**, or in their account.',
      tr: 'Mutfak ve Bar’ın kendi ürünleri, etiketleri ve renkleri vardır. Personel, rolünün izin verdiği alanı görür. Yöneticiler **Etiketler** ekranının üstündeki Mutfak/Bar rozetine dokunarak ya da hesaplarından geçiş yapar.',
    },
    strong: ['bar', 'workspace', 'switch to', 'cocktail', 'kokteyl', 'calisma alani', 'gecis'],
  },
  {
    id: 'mix',
    title: { en: 'Batches made from other batches', tr: 'Başka partilerden yapılan ürünler' },
    body: {
      en: 'Making something from labelled batches? On the print screen tap **Made from…** and pick what went in. The earliest use-by and every allergen carry over. Batches past their date can’t go into anything.\nFor bought-in packs, tap **Add pack date**: the earlier date always wins.',
      tr: 'Etiketli partilerden bir şey mi yapıyorsunuz? Yazdırma ekranında **Nelerden yapıldı?**’ya dokunup içine gireni seçin. En erken SKT ve tüm alerjenler aktarılır. Süresi geçmiş partiler hiçbir şeye eklenemez.\nHazır paketler için **Paket tarihini ekle**’ye dokunun: her zaman daha erken tarih geçerlidir.',
    },
    strong: ['made from', 'mix', 'batch', 'ingredient', 'sauce from', 'pack date', 'smart mix', 'nelerden', 'karisim', 'parti', 'malzeme', 'paket tarihi'],
  },
  {
    id: 'opened',
    title: { en: 'Dry store and opened packs', tr: 'Kuru depo ve açılmış paketler' },
    body: {
      en: 'Opened a pack of rice, pasta, spices, oil, milk or a tin? Print it a label with the **Opened** storage type: it shows the opening date and the date that follows from the product’s shelf life after opening (best before for dry goods, kept chilled or ambient).\nOpened earlier? On the print screen tap **Earlier?** next to Opened and set when. The date counts from then, so it can only come forward.\nEverything that’s open is in **Open packs**, in the Dry Store category or on **Today**: when each pack was opened, by whom and how long it has left. Used up or binned? Tap **Finished**.',
      tr: 'Pirinç, makarna, baharat, yağ, süt ya da konserve mi açtınız? **Açılmış** saklama türüyle etiket yazdırın: etikette açılış tarihi ve ürünün açıldıktan sonraki raf ömrüne göre tarih olur (kuru ürünlerde TETT; soğukta ya da oda sıcaklığında).\nDaha önce mi açıldı? Yazdırma ekranında Açıldı satırındaki **Daha önce mi?**’ye dokunup zamanı girin. Tarih o andan sayılır, yani yalnızca öne gelebilir.\nAçık olan her şey **Açık paketler** listesinde: Kuru depo kategorisinde ya da **Bugün** ekranında. Her paketin ne zaman, kim tarafından açıldığını ve ne kadar süresi kaldığını gösterir. Bitti ya da atıldı mı? **Bitti**’ye dokunun.',
    },
    strong: ['opened', 'open pack', 'open packs', 'opening date', 'when did we open', 'dry store', 'dry goods', 'ambient', 'flour', 'rice', 'pasta', 'spice', 'oil', 'syrup', 'oat milk', 'finished', 'used up', 'acilmis', 'acildi', 'acik paket', 'acilis', 'ne zaman acil', 'kuru depo', 'kuru urun', 'kuru gida', 'pirinc', 'makarna', 'baharat', 'yag', 'surup', 'yulaf', 'oda sicakligi', 'bitti'],
  },
  {
    id: 'storage',
    title: { en: 'Chiller, Frozen and Dry Store', tr: 'Soğutucu, donmuş ve kuru depo' },
    body: {
      en: 'A manager sets where each product is kept in **Settings → Products**: **Chiller**, **Frozen** or **Dry Store** (packs, tins and jars, with a shelf life once opened), each with its own shelf life. If a product can be kept more than one way, pick it under **Stored** on the print screen and the date changes with it.\nMilo doesn’t print Defrosted labels: for anything coming out of the freezer, follow your kitchen’s own procedure.',
      tr: 'Her ürünün nerede saklandığını bir yönetici **Ayarlar → Ürünler** bölümünde girer: **Soğutucu**, **Donmuş** ya da **Kuru depo** (paket, konserve ve kavanoz; açıldıktan sonraki raf ömrüyle). Her birinin kendi raf ömrü vardır. Bir ürün birden fazla şekilde saklanabiliyorsa yazdırma ekranında **Saklama** altında seçin, tarih de buna göre değişir.\nMilo çözülmüş etiketi basmaz: dondurucudan çıkan ürünlerde mutfağınızın kendi prosedürünü uygulayın.',
    },
    strong: ['frozen', 'freeze', 'freezer', 'defrost', 'thaw', 'chilled', 'chiller', 'fridge', 'storage', 'donmus', 'dondur', 'cozul', 'cozdur', 'buzdolabi', 'sogutucu', 'saklama', 'soguk'],
  },
  {
    id: 'voice',
    title: { en: 'Voice labels', tr: 'Sesle etiket' },
    body: {
      en: 'Tap **Voice** in the middle of the tab bar, hold, say the product and how many, like “Hummus, two”, then let go. Any language works and the label still prints in English. Milo always shows the label before it prints. Voice is a preview.',
      tr: 'Alt çubuğun ortasındaki **Ses**’e dokunun, basılı tutun, ürünü ve adedi söyleyin, örneğin “İki humus”, sonra bırakın. Her dilde konuşabilirsiniz, etiket yine İngilizce basılır. Milo yazdırmadan önce etiketi her zaman gösterir. Ses özelliği bir ön izlemedir.',
    },
    strong: ['voice', 'speak', 'say', 'mic', 'microphone', 'nickname', 'ses', 'konus', 'soyle', 'mikrofon', 'takma ad'],
  },
  {
    id: 'brief',
    title: { en: 'Morning brief', tr: 'Sabah özeti' },
    body: {
      en: 'The morning brief card on **Labels** shows what’s expired, what expires today and tomorrow, and what was printed yesterday. **Read it to me** reads it out. It’s built from label history only, so it can’t see what’s actually in the fridge.',
      tr: '**Etiketler** ekranındaki sabah özeti kartı süresi geçenleri, bugün ve yarın bitenleri ve dün yazdırılanları gösterir. **Sesli oku** özeti okur. Yalnızca etiket geçmişinden hazırlanır, buzdolabında gerçekte ne kaldığını göremez.',
    },
    strong: ['morning brief', 'brief', 'summary', 'read it', 'sabah', 'ozet', 'sesli oku'],
  },
  {
    id: 'photos',
    title: { en: 'Product and profile photos', tr: 'Ürün ve profil fotoğrafları' },
    body: {
      en: 'Product photo: **Settings → Products**, tap the product, then **Photo → Add photo**. Profile photo: **Settings → Team**, tap the person, then **Add photo** (only with their OK). Photos are shrunk to about 25 KB and stay on this phone.',
      tr: 'Ürün fotoğrafı: **Ayarlar → Ürünler**, ürüne dokunun, sonra **Fotoğraf → Fotoğraf ekle**. Profil fotoğrafı: **Ayarlar → Ekip**, kişiye dokunun, sonra **Fotoğraf ekle** (yalnızca onun izniyle). Fotoğraflar yaklaşık 25 KB’a küçültülür ve bu telefonda kalır.',
    },
    strong: ['photo', 'picture', 'image', 'camera', 'avatar', 'profile', 'fotograf', 'resim', 'kamera', 'profil'],
  },
  {
    id: 'language',
    title: { en: 'Language', tr: 'Dil' },
    body: {
      en: '**Settings → Venue and language**: English or Türkçe. Labels always print in English.',
      tr: '**Ayarlar → Mekan ve dil**: English ya da Türkçe. Etiketler her zaman İngilizce basılır.',
    },
    strong: ['language', 'turkish', 'english', 'translate', 'dil', 'turkce', 'ingilizce', 'cevir'],
  },
  {
    id: 'install',
    title: { en: 'Putting Milo on a phone', tr: 'Milo’yu telefona yükleme' },
    body: {
      en: 'Open Milo in the phone’s browser, then **Add to Home Screen** (Safari: the Share button; Chrome: the ⋮ menu). It then opens full screen, like an app.',
      tr: 'Milo’yu telefonun tarayıcısında açın, sonra **Ana Ekrana Ekle**’yi seçin (Safari: Paylaş düğmesi; Chrome: ⋮ menüsü). Artık bir uygulama gibi tam ekran açılır.',
    },
    strong: ['install', 'home screen', 'download', 'app store', 'another phone', 'new phone', 'tablet', 'yukle', 'ana ekran', 'indir', 'telefona', 'tablet'],
  },
  {
    id: 'data',
    title: { en: 'Your data', tr: 'Verileriniz' },
    body: {
      en: 'In this prototype, products, labels, photos and the team stay on this device. **Ask Milo** sends your question and a short summary of this venue’s products and settings to Milo’s AI service so it can answer. **Settings → About this prototype → Reset the demo** clears everything.',
      tr: 'Bu prototipte ürünler, etiketler, fotoğraflar ve ekip bu cihazda kalır. **Milo’ya sor**, cevap verebilmek için sorunuzu ve bu işletmenin ürün ve ayarlarının kısa bir özetini Milo’nun yapay zekâ hizmetine gönderir. **Ayarlar → Bu prototip hakkında → Demoyu sıfırla** her şeyi siler.',
    },
    strong: ['data', 'privacy', 'gdpr', 'delete everything', 'reset', 'backup', 'veri', 'gizlilik', 'sifirla', 'yedek', 'kvkk'],
  },
  {
    id: 'contact',
    title: { en: 'Talking to a person', tr: 'Bir kişiyle görüşme' },
    body: {
      en: 'For billing, account changes, faults or anything Milo’s assistant can’t sort out: **WhatsApp us** with the green WhatsApp button at the top of every screen.',
      tr: 'Faturalandırma, hesap değişiklikleri, arızalar ya da Milo asistanının çözemediği her şey için: her ekranın üstündeki yeşil WhatsApp düğmesiyle **WhatsApp’tan yazın**.',
    },
    strong: ['human', 'person', 'someone', 'call', 'phone number', 'whatsapp', 'billing', 'invoice', 'subscription', 'cancel', 'price', 'refund', 'complaint', 'insan', 'biriyle', 'telefon numara', 'fatura', 'abonelik', 'iptal', 'fiyat', 'iade', 'sikayet', 'destek'],
  },
];

const TOPIC_BY_ID = new Map(HELP_TOPICS.map((t) => [t.id, t]));

export function helpTopic(id: string): HelpTopic | undefined {
  return TOPIC_BY_ID.get(id);
}

/** Quick questions offered in Help & support, by topic id. */
export const QUICK_TOPICS = ['printer-faults', 'reprint', 'today', 'useby', 'products', 'allergens'];

/** The question a quick topic asks, in each language. */
export const QUICK_QUESTIONS: Record<string, Record<Lang, string>> = {
  'printer-faults': { en: 'The printer stopped printing', tr: 'Yazıcı baskıyı durdurdu' },
  reprint: { en: 'How do I reprint a label?', tr: 'Etiketi nasıl tekrar yazdırırım?' },
  today: { en: 'How do I clear an expired alert?', tr: 'SKT uyarısını nasıl kaldırırım?' },
  useby: { en: 'How is the use-by worked out?', tr: 'SKT nasıl hesaplanıyor?' },
  products: { en: 'How do I add a new product?', tr: 'Yeni ürünü nasıl eklerim?' },
  allergens: { en: 'Where do the allergens come from?', tr: 'Alerjenler nereden geliyor?' },
};

function score(topic: HelpTopic, text: string, words: string[]): number {
  const hit = (stem: string) => (stem.includes(' ') ? ` ${text} `.includes(` ${stem.trim()}`) : words.some((w) => w.startsWith(stem)));
  return topic.strong.filter(hit).length * 3 + (topic.weak ?? []).filter(hit).length;
}

/**
 * The help topic that best answers a question, or null when nothing fits well
 * enough. Stems are matched in both languages: staff type in either.
 */
export function matchTopic(question: string, lang: Lang): HelpTopic | null {
  const text = fold(question, lang);
  if (!text) return null;
  const words = text.split(' ');
  let best: HelpTopic | null = null;
  let bestScore = 0;
  for (const topic of HELP_TOPICS) {
    const s = score(topic, text, words);
    if (s > bestScore) {
      best = topic;
      bestScore = s;
    }
  }
  return bestScore >= 3 ? best : null;
}

export interface OfflineAnswer {
  text: string;
  topicId: string | null;
}

/** An answer from the help guide alone, for when the AI assistant can't be reached. */
export function offlineAnswer(question: string, lang: Lang): OfflineAnswer {
  const topic = matchTopic(question, lang);
  if (topic) return { text: `**${topic.title[lang]}**\n${topic.body[lang]}`, topicId: topic.id };
  return {
    text:
      lang === 'tr'
        ? 'Bu konuda yardım rehberinde bir cevap bulamadım. Aşağıdaki konulardan birini deneyin ya da **Bir kişiyle konuş**’a dokunun, Milo ekibi yardımcı olsun.'
        : 'I couldn’t find that in the help guide. Try one of the topics below, or tap **Talk to a person** and the Milo team will help.',
    topicId: null,
  };
}

/** Names of buttons and tabs in English and Turkish, so the assistant can name what people see. */
const GLOSSARY_KEYS: StringKey[] = [
  'tab.labels',
  'tab.today',
  'tab.voice',
  'tab.printer',
  'tab.manage',
  'print.storage',
  'print.quantity',
  'print.useBy',
  'print.bestBefore',
  'print.madeFrom',
  'print.packDateAdd',
  'detail.reprint',
  'today.h.expired',
  'today.h.today',
  'today.h.tomorrow',
  'today.h.checked',
  'resolve.button',
  'resolve.undo',
  'common.undo',
  'storage.chilled',
  'storage.frozen',
  'editor.store.chilled',
  'editor.store.opened',
  'storage.opened',
  'printer.useDemo',
  'printer.connectZebra',
  'printer.labelSize',
  'printer.paperOut',
  'printer.headOpen',
  'printer.disconnected',
  'printer.test',
  'today.status.failed',
  'today.status.uncertain',
  'kitchen.products',
  'kitchen.addProduct',
  'kitchen.categories',
  'home.addCategory',
  'kitchen.team',
  'kitchen.labelsSection',
  'kitchen.useByRule',
  'kitchen.showAllergens',
  'kitchen.language',
  'kitchen.changeLog',
  'account.switchUser',
  'editor.contains',
  'editor.free',
  'brief.read',
  'support.title',
  'support.ai.title',
  'support.team.title',
  'support.wa.title',
];

/** The help guide as plain text, for the AI assistant's instructions. */
export function helpBookText(): string {
  const topics = HELP_TOPICS.map((t) => `### ${t.title.en}\n${t.body.en}`).join('\n\n');
  const glossary = GLOSSARY_KEYS.map((k) => `- ${translate('en', k)} = ${translate('tr', k)}`).join('\n');
  return `${topics}\n\n### Button and tab names (English = Turkish)\n${glossary}`;
}

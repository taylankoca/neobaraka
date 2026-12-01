import { useEffect, useRef, useState } from 'react';

export const TERMS_VERSION = '2026-12-01b';

function Kanun({
  no,
  children,
}: {
  no: number;
  children: string;
}) {
  const href = `https://www.mevzuat.gov.tr/MevzuatMetin/1.5.${no}.htm`;
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="nb-link">
      {children}
    </a>
  );
}

export function TermsArticles() {
  return (
    <div className="nb-terms-copy">
      <p className="text-[11px] uppercase tracking-wider text-metu-gray">neobaraka kullanıcı sözleşmesi · sürüm {TERMS_VERSION}</p>
      <p>
        burası bir sözlük. sen yazarsın, başkası okur. biz sunucuyu açık tutarız.
        kayda basmadan önce bunu baştan sona oku. okumadan, kabul etmeden üye olunmaz.
      </p>
      <p>
        amacımız, piyasada çoğalan düşük nitelikli sözlüklerin yerine, zekâsıyla seçilmiş
        bir topluluğun ortak dikkatini burada toplamaktır. yazı acele etmez; birbirini okuyan insanlar birikir.
      </p>
      <p>
        ilerde bu işten gelir elde etmek isteriz. buna ilişkin bir planımız henüz yoktur:
        bugün bir ücret, bir tarife, bir ürün yok. günün birinde olursa bu metin değişir, sürüm yenilenir.
      </p>

      <h2>1. kim, ne</h2>
      <p>
        bu metin seni (yazar / kullanıcı) ile neobaraka.com’u işleten taraf arasında bağlar.
        işleten,{' '}
        <a href="https://livstag.com" target="_blank" rel="noreferrer noopener" className="nb-link">livstag.com</a>
        {' '}üzerindeki LIVSTAG YAZILIM ORGANİZASYON YAYINCILIK TİCARET LİMİTED ŞİRKETİ’dir.
        Kızılırmak Mahallesi, Dumlupınar Bulvarı, No: 3 C-1 / 160, Çankaya, Ankara — Türkiye.
        yazışma: livstag@livstag.com.
        vergi no: 6081259643 (Başkent VD). ticaret sicil no: 445351.
        mersis no: 0608 1259 6430 0001.
      </p>
      <p>
        site, kullanıcıların ürettiği başlık, entry, ek, fotoğraf, mesaj ve benzeri içeriğe
        {' '}<Kanun no={5651}>5651 sayılı Kanun</Kanun> md. 5 anlamında yer sağlar.
        sen, yayına verdiğin her satır için aynı kanunun md. 4 anlamında içerik sağlayıcısın.
        yazının sahibi ve birinci muhatabı sensin. biz metni senin yerine düzeltmeyiz.
      </p>

      <h2>2. yaş</h2>
      <p>
        kayıt için {` `}
        <Kanun no={4721}>4721 sayılı Türk Medeni Kanunu</Kanun>
        {' '}md. 11 uyarınca ergin olman gerekir: 18 yaşını doldurmuş olacaksın.
        18 yaşını doldurmamışsan üye olunamaz.
      </p>

      <h2>3. hesap</h2>
      <p>
        kayıt yalnızca ad.soyad@metu.edu.tr ile açılır. öğrenci numarasıyla açılmış adresler kabul edilmez.
        hesap, e-postadaki doğrulama bağlantısına basınca çalışır. kullanıcı adın seni temsil eder.
        başkasının adına, sahte kimlikle ya da otomatik hesaplarla kayıt olunmaz.
        şifreni sen korursun. başkası ele geçirirse doğabilecek zarardan sen sorumlu olursun.
      </p>

      <h2>4. yazdığın metnin sorumluluğu</h2>
      <p>
        entry önceden denetlenmez. yayına girdiği anda hukuki sorumluluk başlar.
        sonradan silmen, bizim silmemiz veya şikâyet üzerine kaldırmamız bu sorumluluğu ortadan kaldırmaz.
      </p>
      <p>
        özellikle şunlar yasaktır; ilgili maddeler {' '}
        <Kanun no={5237}>5237 sayılı Türk Ceza Kanunu</Kanun>
        {' '}içindedir:
      </p>
      <ul>
        <li>hakaret, tehdit, iftira (TCK md. 125, 106, 267)</li>
        <li>özel hayatın gizliliğini ihlal, kişisel veriyi hukuka aykırı kaydetme / yayma (TCK md. 134, 135, 136)</li>
        <li>halkı kin ve düşmanlığa tahrik, müstehcenlik (TCK md. 216, 226)</li>
        <li>çocuklara yönelik cinsel içerik kabul edilmez</li>
        <li>başkasının eserini kaynak göstermeden kullanmak</li>
        <li>zararlı yazılım, hesap ele geçirme, siteyi kilitleme (TCK md. 243 vd.)</li>
      </ul>
      <p>
        kurala veya kanuna aykırı içerik kaldırılabilir; hesap bir süreliğine durdurulabilir veya kapatılabilir.
        sözlüğün düzenini korumak için, gerektiğinde kısa bir gerekçeyle de müdahale edebiliriz.
      </p>

      <h2>5. telif</h2>
      <p>
        yazdığın metnin eser sahibisin.
        {' '}<Kanun no={5846}>5846 sayılı Fikir ve Sanat Eserleri Kanunu</Kanun>
        {' '}sana mali ve manevi hakları verir. bu hakları bize devretmiş olmazsın.
      </p>
      <p>
        kaydolmakla bize, yalnızca bu siteyi işletmek için gereken kadarını bırakıyorsun:
        içeriği neobaraka.com’da göstermek, önbelleğe almak, yedeklemek, teknik olarak kopyalamak
        ve hukuka aykırılığı gidermek. coğrafya ve süre, hesabın ve içeriğin sitede durduğu kadardır.
        metnini kitaplaştırmaz, başka bir yayıncıya satmaz ve dilediğimiz yerde kullanmayız.
        sen silersen ileriye dönük gösterimi keseriz. yasal saklama yükümlülüğü ayrıdır.
      </p>
      <p>
        başkasının eserini ancak kanunun izin verdiği ölçüde ve atıfla kullan.
        aksi halde hem o kişiye hem bize karşı sen sorumlu olursun.
      </p>

      <h2>6. kişisel veri</h2>
      <p>
        işlediğimiz başlıca veri: kullanıcı adı, e-posta, şifre özeti, profil alanları,
        fotoğraf ve ekler, oy / badi / mesaj / bildirim kayıtları, ip ve erişim günlükleri.
        amaç: sözlüğü çalıştırmak, hesabı doğrulamak, kötüye kullanımı kesmek, yasal yükümlülüğü yerine getirmek.
      </p>
      <p>
        dayanak:{' '}
        <Kanun no={6698}>6698 sayılı Kişisel Verilerin Korunması Kanunu</Kanun>
        {' '}md. 5 (sözleşmenin kurulması ve meşru menfaat) ve 5651 md. 5 trafik bilgisi yükümlülüğü.
        kaynak ip, bağlantının başlangıç ve bitiş zamanı, istenen adres ve işlem türü bir yıl saklanır; süre dolunca silinir.
        hakların KVKK md. 11’de yazılıdır: öğrenme, düzeltme, silme, itiraz.
        başvuru yolu KVKK md. 13’tür. yetkili merci usulüne uygun isterse veri paylaşılır.
      </p>
      <p>
        çerez: oturum, tercih (ör. yazı boyu) ve ziyaret ölçümü. ziyaret sayısı google tag manager ile google analytics’e gider. reklam ağı yok.
        entry’de, mesajda veya profilde kendin paylaştığın bilgi herkese açık hale gelir; sonradan herkesten geri almamız her zaman mümkün olmaz.
      </p>

      <h2>7. yer sağlama sınırı</h2>
      <p>
        5651 md. 5: yer sağlayıcı, hukuka aykırılığı bilmediği sürece içeriği denetlemek zorunda değildir.
        haberdar edilince erişimi keseriz. mahkeme / idari emir gelirse uygularız.
        üçüncü sitelere giden bağlantılar, yüklediğin dosyanın içeriği ve kaybolabilecek yedekler için garanti veremeyiz.
        {' '}<Kanun no={6098}>6098 sayılı Türk Borçlar Kanunu</Kanun>
        {' '}çerçevesinde hizmet olduğu gibi sunulur: zaman zaman kesinti, hata veya kayıp olabilir. senin için önemli olanın yedeğini almanı rica ederiz.
      </p>

      <h2>8. mesaj, fotoğraf, ek</h2>
      <p>
        özel mesaj, mahkeme önünde gizli kalmayabilir; kayıt tutulabilir.
        fotoğraf ve eke düşülen yorumlar da aynı kurallara tabidir.
        başkasının izinsiz görüntüsü, izinsiz belge, ödevin tamamı ve lisanslı bir yazılımın kırığı yüklenemez.
      </p>

      <h2>9. delil ve hukuk</h2>
      <p>
        uyuşmazlıkta e-posta, ip, erişim kaydı ve sunucu logları,
        {' '}<Kanun no={6100}>6100 sayılı Hukuk Muhakemeleri Kanunu</Kanun>
        {' '}md. 193 anlamında delil olarak ileri sürülebilir.
        uygulanacak hukuk: Türkiye Cumhuriyeti hukuku.
        yetkili yargı yeri, kanunun genel ve özel yetki kurallarına göre belirlenir
        (HMK md. 6 vd.; tacir olmayan tarafla yetki sözleşmesi yapılmaz, HMK md. 17).
      </p>

      <h2>10. değişiklik</h2>
      <p>
        bu metin değişebilir. sürüm tarihi tepededir. esaslı bir değişiklikten sonra yazmaya devam etmek
        yeni metni kabul sayılır. kabul etmezsen yazmaya ara verebilir, hesabını kapatabilirsin.
      </p>

      <p>
        sonuna geldin. devam ediyorsan metni okuduğunu, 18 yaşını doldurduğunu ve kabul ettiğini belirtmiş olursun.
        kutuyu işaretle, sonra kayıt ol.
      </p>
    </div>
  );
}

export function TermsScroll({
  onComplete,
  completed,
}: {
  onComplete: () => void;
  completed: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState(true);

  const check = () => {
    const el = ref.current;
    if (!el) return;
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
    if (atEnd) {
      setHint(false);
      if (!completed) onComplete();
    }
  };

  useEffect(() => {
    if (!completed) setHint(true);
  }, [completed]);

  return (
    <div>
      <div
        ref={ref}
        className="nb-terms"
        tabIndex={0}
        onScroll={check}
        role="region"
        aria-label="kullanıcı sözleşmesi"
      >
        <TermsArticles />
      </div>
      {hint && !completed && (
        <p className="nb-terms-hint">kayıt için metni sonuna kadar kaydır.</p>
      )}
      {completed && (
        <p className="nb-terms-hint is-done">sonuna geldin. aşağıdan kabul edince kayıt tamamlanır.</p>
      )}
    </div>
  );
}

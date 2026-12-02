(() => {
  'use strict';
  const languages = Object.freeze({
    zh:'純中文（不加外語）', en:'英文', vi:'越南文', id:'印尼文',
    cs:'捷克文', ko:'韓文', ja:'日文', fr:'法文', th:'泰文',
    es:'西班牙文', fil:'菲律賓文', km:'柬埔寨文'
  });
  // English keys are the existing student copy. Columns follow this language order.
  const columns = ['vi', 'id', 'ko', 'ja', 'fr', 'es', 'cs', 'fil', 'th', 'km'];
  const rows = `Back|Quay lại|Kembali|뒤로|戻る|Retour|Volver|Zpět|Bumalik|กลับ|ត្រឡប់
Match|Ghép từ|Cocokkan|짝 맞추기|組み合わせ|Associer|Emparejar|Přiřadit|Itugma|จับคู่|ផ្គូផ្គង
Type|Gõ chữ|Ketik|입력|入力|Saisir|Escribir|Psát|Mag-type|พิมพ์|វាយ
Listen|Nghe|Dengar|듣기|聞く|Écouter|Escuchar|Poslech|Makinig|ฟัง|ស្តាប់
Play|Phát|Putar|재생|再生|Lire|Reproducir|Přehrát|I-play|เล่นเสียง|ចាក់សំឡេង
Tap to retry|Bấm để thử lại|Ketuk untuk coba lagi|눌러서 다시 시도|タップして再試行|Touchez pour réessayer|Toca para reintentar|Klepněte a zkuste znovu|I-tap para ulitin|แตะเพื่อลองใหม่|ចុចដើម្បីសាកម្តងទៀត
Words to review|Từ cần ôn|Kata untuk diulas|복습할 단어|復習する単語|Mots à revoir|Palabras para repasar|Slova k procvičení|Mga salitang babalikan|คำที่ควรทบทวน|ពាក្យត្រូវរំឭក
Practice history|Lịch sử luyện tập|Riwayat latihan|연습 기록|練習履歴|Historique|Historial|Historie cvičení|Talaan ng pagsasanay|ประวัติการฝึก|ប្រវត្តិហាត់
Submit Homework|Nộp bài|Kirim tugas|과제 제출|課題を提出|Rendre le devoir|Entregar tarea|Odevzdat úkol|Ipasa ang takdang-aralin|ส่งการบ้าน|ដាក់កិច្ចការ
Activity|Bài tập|Latihan|활동|活動|Activité|Actividad|Cvičení|Gawain|กิจกรรม|សកម្មភាព
Times|Lần|Kali|횟수|回数|Essais|Intentos|Pokusy|Ulit|ครั้ง|ចំនួនដង
Result|Kết quả|Hasil|결과|結果|Résultat|Resultado|Výsledek|Resulta|ผล|លទ្ធផល
Details|Chi tiết|Rincian|상세|詳細|Détails|Detalles|Podrobnosti|Detalye|รายละเอียด|ព័ត៌មានលម្អិត
Incomplete|Chưa xong|Belum selesai|미완료|未完了|Inachevé|Incompleto|Nedokončeno|Hindi tapos|ยังไม่เสร็จ|មិនទាន់ចប់
View|Xem|Lihat|보기|見る|Voir|Ver|Zobrazit|Tingnan|ดู|មើល
Saved on this device|Lưu trên máy này|Tersimpan di perangkat ini|이 기기에 저장|この端末に保存|Enregistré sur cet appareil|Guardado en este dispositivo|Uloženo v tomto zařízení|Naka-save sa device na ito|บันทึกในเครื่องนี้|រក្សាទុកក្នុងឧបករណ៍នេះ
Please try again|Vui lòng thử lại|Silakan coba lagi|다시 시도하세요|もう一度お試しください|Réessayez|Inténtalo de nuevo|Zkuste to znovu|Pakisubukan muli|โปรดลองอีกครั้ง|សូមសាកម្តងទៀត
Word cards|Thẻ từ|Kartu kata|단어 카드|単語カード|Cartes de mots|Tarjetas|Kartičky|Mga kard ng salita|บัตรคำ|កាតពាក្យ
Activities|Bài tập|Latihan|활동|活動|Activités|Actividades|Cvičení|Mga gawain|กิจกรรม|សកម្មភាព
Done|Đã xong|Selesai|완료|完了|Terminé|Hecho|Hotovo|Tapos|เสร็จแล้ว|ចប់
Not started|Chưa làm|Belum mulai|시작 전|未開始|À faire|Sin empezar|Nezahájeno|Di pa nagsimula|ยังไม่เริ่ม|មិនទាន់ចាប់ផ្តើម
Vocabulary practice|Luyện từ vựng|Latihan kosakata|어휘 연습|語彙練習|Pratique du vocabulaire|Práctica de vocabulario|Procvičování slovíček|Pagsasanay sa bokabularyo|ฝึกคำศัพท์|ហាត់វាក្យសព្ទ
Typing|Gõ chữ|Ketik|입력|入力|Saisir|Escribir|Psaní|Mag-type|พิมพ์|វាយ
Speed|Tốc độ|Kecepatan|속도|速度|Vitesse|Velocidad|Rychlost|Bilis|ความเร็ว|ល្បឿន
Drop speed|Tốc độ rơi|Kecepatan jatuh|낙하 속도|落下速度|Vitesse de chute|Velocidad de caída|Rychlost pádu|Bilis ng bagsak|ความเร็วที่ตก|ល្បឿនធ្លាក់
Sent|Đã gửi|Terkirim|전송됨|送信済み|Envoyé|Enviado|Odesláno|Naipadala|ส่งแล้ว|បានផ្ញើ
Name|Tên|Nama|이름|名前|Nom|Nombre|Jméno|Pangalan|ชื่อ|ឈ្មោះ
Confirm|Xác nhận|Konfirmasi|확인|確定|Confirmer|Confirmar|Potvrdit|Kumpirmahin|ยืนยัน|បញ្ជាក់
Enter your name|Nhập tên|Masukkan nama|이름을 입력하세요|名前を入力|Saisissez votre nom|Escribe tu nombre|Zadejte jméno|Ilagay ang pangalan|กรอกชื่อ|បញ្ចូលឈ្មោះ
Look and type|Nhìn rồi gõ|Lihat lalu ketik|보고 입력|見て入力|Regarder et saisir|Mira y escribe|Dívejte se a pište|Tumingin at mag-type|ดูแล้วพิมพ์|មើលហើយវាយ
Listen and type|Nghe rồi gõ|Dengar lalu ketik|듣고 입력|聞いて入力|Écouter et saisir|Escucha y escribe|Poslouchejte a pište|Makinig at mag-type|ฟังแล้วพิมพ์|ស្តាប់ហើយវាយ
Typing Practice|Luyện gõ|Latihan mengetik|입력 연습|入力練習|Saisie|Práctica de escritura|Procvičování psaní|Pagsasanay sa pag-type|ฝึกพิมพ์|ហាត់វាយ
Review|Ôn tập|Ulangi|복습|復習|Réviser|Repasar|Opakovat|Balikan|ทบทวน|រំឭក
Start|Bắt đầu|Mulai|시작|開始|Démarrer|Empezar|Začít|Simulan|เริ่ม|ចាប់ផ្តើម
Choose a character|Chọn một chữ|Pilih satu aksara|글자를 고르세요|字を一つ選ぶ|Choisissez un caractère|Elige un carácter|Vyberte znak|Pumili ng karakter|เลือกตัวอักษร|ជ្រើសអក្សរមួយ
Try again|Thử lại|Coba lagi|다시 시도|再試行|Réessayer|Reintentar|Zkusit znovu|Subukan muli|ลองอีกครั้ง|សាកម្តងទៀត
No matches|Không có chữ phù hợp|Tidak ada aksara yang cocok|일치하는 글자 없음|候補なし|Aucun résultat|Sin coincidencias|Žádná shoda|Walang tugma|ไม่พบตัวอักษร|រកមិនឃើញអក្សរ
Pinyin|Pinyin|Pinyin|병음|ピンイン|Pinyin|Pinyin|Pinyin|Pinyin|พินอิน|ភីនអ៊ីន
Zhuyin|Chú âm|Zhuyin|주음|注音|Zhuyin|Zhuyin|Ču-jin|Zhuyin|จู้อิน|ជូអ៊ីន
Practice Report|Báo cáo luyện tập|Laporan latihan|연습 보고서|練習レポート|Bilan|Informe de práctica|Přehled cvičení|Ulat ng pagsasanay|สรุปการฝึก|របាយការណ៍ហាត់
Download Image|Tải ảnh|Unduh gambar|이미지 저장|画像保存|Télécharger|Descargar imagen|Stáhnout obrázek|I-download ang larawan|ดาวน์โหลดภาพ|ទាញយករូបភាព
Share Image|Chia sẻ ảnh|Bagikan gambar|이미지 공유|画像共有|Partager l’image|Compartir imagen|Sdílet obrázek|Ibahagi ang larawan|แชร์ภาพ|ចែករំលែករូបភាព
Take a screenshot|Chụp màn hình|Ambil tangkapan layar|화면을 캡처하세요|スクリーンショットを撮る|Faites une capture d’écran|Haz una captura de pantalla|Pořiďte snímek obrazovky|Mag-screenshot|จับภาพหน้าจอ|ថតអេក្រង់
Download the image first|Tải ảnh trước|Unduh gambar dulu|이미지를 먼저 저장하세요|先に画像を保存|Téléchargez d’abord l’image|Descarga primero la imagen|Nejprve stáhněte obrázek|I-download muna ang larawan|ดาวน์โหลดภาพก่อน|ទាញយករូបភាពជាមុន
Close result|Đóng kết quả|Tutup hasil|결과 닫기|結果を閉じる|Fermer les résultats|Cerrar resultados|Zavřít výsledky|Isara ang resulta|ปิดผล|បិទលទ្ធផល
Sorry, please try again. You can do it!|Thử lại nhé. Bạn làm được!|Coba lagi. Kamu bisa!|다시 해 보세요. 할 수 있어요!|もう一度！できるよ！|Réessaie, tu peux y arriver !|¡Inténtalo otra vez! ¡Tú puedes!|Zkus to znovu. Zvládneš to!|Subukan muli. Kaya mo ’yan!|ลองอีกครั้งนะ ทำได้แน่นอน!|សាកម្តងទៀត អ្នកធ្វើបាន!
Good job!|Giỏi lắm!|Bagus!|잘했어요!|よくできました！|Bravo !|¡Bien hecho!|Výborně!|Magaling!|เก่งมาก!|ធ្វើបានល្អ!
Save PDF|Lưu PDF|Simpan PDF|PDF 저장|PDF保存|Enregistrer PDF|Guardar PDF|Uložit PDF|I-save ang PDF|บันทึก PDF|រក្សាទុក PDF
Share PDF|Chia sẻ PDF|Bagikan PDF|PDF 공유|PDF共有|Partager PDF|Compartir PDF|Sdílet PDF|Ibahagi ang PDF|แชร์ PDF|ចែករំលែក PDF
Save|Lưu|Simpan|저장|保存|Enregistrer|Guardar|Uložit|I-save|บันทึก|រក្សាទុក
Share|Chia sẻ|Bagikan|공유|共有|Partager|Compartir|Sdílet|Ibahagi|แชร์|ចែករំលែក
Again|Làm lại|Ulangi|다시|もう一度|Rejouer|Repetir|Znovu|Ulitin|เล่นอีก|ម្ដងទៀត
Save PDF → LINE ＋ File|Lưu PDF rồi gửi qua LINE|Simpan PDF lalu kirim lewat LINE|PDF 저장 후 LINE으로 보내기|PDFを保存しLINEで送信|Enregistrez le PDF, puis envoyez-le dans LINE|Guarda el PDF y envíalo por LINE|Uložte PDF a pošlete ho přes LINE|I-save ang PDF at ipadala sa LINE|บันทึก PDF แล้วส่งทาง LINE|រក្សាទុក PDF រួចផ្ញើតាម LINE
Open PDF|Mở PDF|Buka PDF|PDF 열기|PDFを開く|Ouvrir PDF|Abrir PDF|Otevřít PDF|Buksan ang PDF|เปิด PDF|បើក PDF
My record|Lịch sử của tôi|Riwayat saya|내 기록|自分の記録|Mon historique|Mi historial|Moje záznamy|Talaan ko|บันทึกของฉัน|កំណត់ត្រារបស់ខ្ញុំ
Have you downloaded your results?|Bạn đã tải kết quả chưa?|Sudah mengunduh hasil?|결과를 저장했나요?|結果を保存しましたか？|Avez-vous téléchargé vos résultats ?|¿Descargaste tus resultados?|Stáhli jste si výsledky?|Na-download mo na ang resulta?|ดาวน์โหลดผลแล้วหรือยัง|បានទាញយកលទ្ធផលហើយឬនៅ?
Go back to download|Quay lại để tải|Kembali untuk unduh|돌아가서 저장|戻って保存|Retour au téléchargement|Volver a descargar|Zpět ke stažení|Bumalik para mag-download|กลับไปดาวน์โหลด|ត្រឡប់ទៅទាញយក
Close results|Đóng kết quả|Tutup hasil|결과 닫기|結果を閉じる|Fermer les résultats|Cerrar resultados|Zavřít výsledky|Isara ang resulta|ปิดผล|បិទលទ្ធផល
Practice again|Luyện lại|Latihan lagi|다시 연습|再練習|Recommencer|Practicar de nuevo|Procvičit znovu|Magsanay muli|ฝึกอีกครั้ง|ហាត់ម្ដងទៀត
Picture|Ảnh|Gambar|이미지|画像|Image|Imagen|Obrázek|Larawan|ภาพ|រូបភាព
Hold to save|Nhấn giữ để lưu|Tahan untuk simpan|길게 눌러 저장|長押しで保存|Appui long pour enregistrer|Mantén pulsado para guardar|Podržte pro uložení|Pindutin nang matagal para i-save|กดค้างเพื่อบันทึก|ចុចឱ្យជាប់ដើម្បីរក្សាទុក
Previous|Trước|Sebelumnya|이전|前へ|Précédent|Anterior|Předchozí|Nauna|ก่อนหน้า|មុន
Next|Tiếp|Berikutnya|다음|次へ|Suivant|Siguiente|Další|Susunod|ถัดไป|បន្ទាប់
Close greeting|Đóng lời chào|Tutup sapaan|인사 닫기|あいさつを閉じる|Fermer l’accueil|Cerrar saludo|Zavřít pozdrav|Isara ang pagbati|ปิดคำทักทาย|បិទការសួរសុខទុក្ខ
Are you ready?|Sẵn sàng chưa?|Sudah siap?|준비됐나요?|準備はいいですか？|Prêt ?|¿Todo listo?|Připraveni?|Handa na ba?|พร้อมหรือยัง|ត្រៀមហើយឬនៅ?
Play greeting|Phát lời chào|Putar sapaan|인사 재생|あいさつを再生|Écouter l’accueil|Reproducir saludo|Přehrát pozdrav|I-play ang pagbati|เล่นคำทักทาย|ចាក់សំឡេងសួរសុខទុក្ខ
Stars|Sao|Bintang|별|星|Étoiles|Estrellas|Hvězdy|Bituin|ดาว|ផ្កាយ
Close your results?|Đóng kết quả?|Tutup hasil?|결과를 닫을까요?|結果を閉じますか？|Fermer les résultats ?|¿Cerrar resultados?|Zavřít výsledky?|Isara ang resulta?|ปิดผลไหม|បិទលទ្ធផលឬ?
Back to results|Về kết quả|Kembali ke hasil|결과로 돌아가기|結果に戻る|Retour aux résultats|Volver a resultados|Zpět k výsledkům|Bumalik sa resulta|กลับไปดูผล|ត្រឡប់ទៅលទ្ធផល
Preparing image|Đang tạo ảnh|Menyiapkan gambar|이미지 준비 중|画像を準備中|Image en cours|Preparando imagen|Příprava obrázku|Inihahanda ang larawan|กำลังเตรียมภาพ|កំពុងរៀបចំរូបភាព
Preparing PDF|Đang tạo PDF|Menyiapkan PDF|PDF 준비 중|PDFを準備中|PDF en cours|Preparando PDF|Příprava PDF|Inihahanda ang PDF|กำลังเตรียม PDF|កំពុងរៀបចំ PDF
Wait|Chờ|Tunggu|잠시만요|お待ちください|Patientez|Espera|Počkejte|Sandali|รอสักครู่|សូមរង់ចាំ
Save first|Lưu trước|Simpan dulu|먼저 저장|先に保存|Enregistrez d’abord|Guarda primero|Nejprve uložte|I-save muna|บันทึกก่อน|រក្សាទុកជាមុន
PDF sharing unavailable|Không chia sẻ được PDF|PDF tidak bisa dibagikan|PDF를 공유할 수 없어요|PDFを共有できません|Partage PDF indisponible|No se puede compartir el PDF|PDF nelze sdílet|Hindi maibahagi ang PDF|แชร์ PDF ไม่ได้|មិនអាចចែករំលែក PDF
Cancel|Hủy|Batal|취소|キャンセル|Annuler|Cancelar|Zrušit|Kanselahin|ยกเลิก|បោះបង់
Download|Tải xuống|Unduh|다운로드|ダウンロード|Télécharger|Descargar|Stáhnout|I-download|ดาวน์โหลด|ទាញយក
Auto Shuffling...|Đang xáo thẻ|Mengacak kartu|카드 섞는 중|カードを並べ替え中|Mélange des cartes|Mezclando fichas|Míchání karet|Hinahalo ang mga kard|กำลังสลับการ์ด|កំពុងច្របល់កាត
Keyboard|Bàn phím|Papan ketik|키보드|キーボード|Clavier|Teclado|Klávesnice|Keyboard|แป้นพิมพ์|ក្ដារចុច
Delete|Xóa|Hapus|삭제|削除|Effacer|Borrar|Smazat|Burahin|ลบ|លុប
Neutral tone|Thanh nhẹ|Nada netral|경성|軽声|Ton neutre|Tono neutro|Neutrální tón|Neutral na tono|เสียงเบา|សំឡេងស្រាល
First tone|Thanh 1|Nada 1|1성|第一声|Ton 1|Tono 1|1. tón|Unang tono|เสียงที่ 1|សំឡេងទី ១`;
  const dictionary = Object.fromEntries(rows.split('\n').map(row => {
    const [english, ...translations] = row.split('|');
    return [english, translations];
  }));
  dictionary['Try again please.'] = dictionary['Try again'];
  dictionary['Listen and Type'] = dictionary['Listen and type'];
  const params = new URLSearchParams(location.search);
  const requested = params.get('lang');
  const language = params.get('data') && Object.hasOwn(languages, requested) ? requested : 'en';
  function get(english) {
    if (language === 'zh') return '';
    if (language === 'en') return english;
    return dictionary[english]?.[columns.indexOf(language)] || english;
  }
  function pair(chinese, english, separator = ' · ', reverse = false) {
    const translation = get(english);
    return translation ? (reverse ? translation + separator + chinese : chinese + separator + translation) : chinese;
  }
  function localize(root) {
    if (language === 'en') return;
    root.querySelectorAll('[data-student-aria]').forEach(node => {
      node.setAttribute('aria-label', pair(...JSON.parse(node.dataset.studentAria)));
    });
    root.querySelectorAll('[data-student-en]').forEach(node => {
      const translated = get(node.dataset.studentEn);
      node.textContent = translated
        ? (node.dataset.studentPrefix || '') + translated + (node.dataset.studentSuffix || '')
        : language === 'zh' ? (node.dataset.studentZh || '') : '';
      node.lang = language;
      node.hidden = !node.textContent;
    });
  }
  window.IMIStudentLanguage = Object.freeze({languages, language, get, pair, localize});
})();

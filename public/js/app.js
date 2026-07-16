// public/js/app.js

const translations = {
    cs: {
        nav_uvod: "ÚVOD", nav_onas: "O NÁS", nav_cenik: "CENÍK", nav_trasy: "TRASY", nav_aktuality: "AKTUALITY", nav_klet: "KLEŤ", nav_kontakt: "KONTAKT",
        nav_raft: "Půjč si raft", nav_login: "Přihlásit se",
        form_title: "Zarezervujte si svou jízdu z Kleti", form_subtitle: "Vyplňte formulář níže a my vám koloběžky připravíme.",
        form_jmeno: "Jméno a příjmení", form_jmeno_ph: "Např. Jan Novák", form_email: "E-mail", form_email_ph: "vas@email.cz",
        form_telefon: "Telefonní číslo", form_telefon_ph: "123 456 789", form_trasa: "Cílová trasa", form_trasa_ph: "-- Vyberte cíl --",
        form_datum: "Datum jízdy", form_dospele: "Dospělé koloběžky", form_stredni: "Střední koloběžky", form_detske: "Dětské koloběžky",
        form_vyvoz_check: "Mám zájem o vývoz mikrobusem na Kleť", form_vyvoz_osoby: "Počet osob (min. 2):",
        form_poznamka: "Poznámka (volitelné)", form_poznamka_ph: "Zde nám můžete nechat vzkaz nebo speciální požadavek...",
        form_promo: "Vložit promo kód", form_promo_ph: "Zadejte 10místný kód", btn_odeslat: "Odeslat rezervaci",
        sum_title: "Souhrn rezervace", sum_jmeno: "Jméno:", sum_email: "E-mail:", sum_telefon: "Telefon:", sum_trasa: "Trasa:", sum_datum: "Datum:",
        sum_dospele: "Dospělé", sum_stredni: "Střední", sum_detske: "Dětské", sum_vyvoz: "Vývoz", sum_osob: "osob", sum_celkem: "Celková cena:",
        sum_helmy: "Ochranné přilby", sum_zamky: "Zámky ke koloběžkám",
        sum_note: "* Platba probíhá na místě v hotovosti nebo kartou.",
        txt_intro: "Přijďte se k nám svézt na koloběžce z Kleti a projeďte se v CHKO Blanský les, zažijete nezapomenutelnou jízdu s převýšením až 630 metrů.",
        txt_jak_title: "Jak probíhá půjčení koloběžek", 
        txt_jak_1: "Náš stánek se nachází přímo pod rozhlednou vedle vchodu do restaurace na vrcholu Kleti. K zapůjčení koloběžek je potřeba Váš občanský průkaz a souhlas s jízdou na vlastní nebezpečí. Poté dojde k předání helmy, podrobnému vysvětlení trasy a bezpečné jízdy na koloběžce s praktickými ukázkami. Poté si přebíráte koloběžky a sjíždíte do cíle.",
        txt_jak_2: "Mladší děti ve věku 5-8 let, které nezvládnou samostatnou jízdu, mohou jet v doprovodu rodiče na jedné koloběžce.",
        txt_proc_title: "Proč si půjčit koloběžky z Kleti",
        txt_proc_1: "Jsme nejstarší půjčovna koloběžek v Čechách. Koloběžkový sjezd provozujeme od roku 2008. Jako jediná oficiální půjčovna působíme na Kleti. Máme mnoho zkušeností s půjčováním koloběžek jednotlivcům i skupinám až 80 osob, školními výlety a dalšími akcemi. Individuálním přístupem vám předáváme své zkušenosti s jízdou na koloběžce, aby byla zajištěna maximální bezpečnost na trase, a vy jste si užili sjezd naplno.",
        mod_title: "Naše modely koloběžek", mod_d_title: "Dospělá koloběžka", mod_d_desc: "Ideální do terénu a na nerovné plochy od asfaltu přes šotolinu až po písek. Odpružená vidlice, široké pneu.",
        mod_s_title: "Střední koloběžka", mod_s_desc: "Ideální do terénu a na nerovné plochy od asfaltu přes šotolinu až po písek. Univerzální model.",
        mod_kid_title: "Dětská koloběžka", mod_kid_desc: "Ideální pro kombinaci terénu a asfaltu. Hravý stroj pro \"velké děti\" a samozřejmě i ty menší.",
        mod_vaha: "Hmotnost:", mod_nosnost: "Nosnost:", mod_kola: "Kola (Přední/Zadní):", mod_rozmery: "Rozměry (D x V):", mod_naslap: "Délka nášlapu:", mod_vyska: "Výška jezdce:", mod_ram: "Rám:",
        akt_title: "Aktuality a Počasí z Kleti", akt_pocasi: "Počasí", akt_kamera: "Živý přenos",
        klet_title: "Co nabízí vrchol Kleť (1084 m n.m.)",
        klet_rozhledna_t: "Rozhledna Josefova věž", klet_rozhledna_d: "Nejstarší kamenná rozhledna v Čechách (z roku 1822). Je otevřena 24 hodin denně přes turniket. Nabízí unikátní výhled až na Alpy.",
        klet_chata_t: "Tereziina chata", klet_chata_d: "Horská chata s výbornou restaurací a ubytováním vybudovaná v roce 1925. V sezóně je obvykle otevřena denně pro načerpání sil.",
        klet_hvezda_t: "Hvězdárna Kleť", klet_hvezda_d: "Světově známá observatoř věnující se sledování planetek a komet. Pro veřejnost pořádá v létě a o vybraných víkendech prohlídky.",
        klet_lanovka_t: "Lanovka a Vysílač", klet_lanovka_d: "Kromě 180m vysokého vysílače zde končí i sedačková lanovka z Krasetína, která funguje od roku 1961 (jízda trvá 15 minut).",
        cen_desc: "V uvedených cenách je zahrnuto půjčení koloběžky, ochranné přilby a mapy.",
        cen_stejna: "Cena je stejná pro všechny", cen_dospela: "Dospělá osoba (velká koloběžka):", cen_stredni: "Dospělá osoba (střední koloběžka):", cen_dite: "Dítě do 10-ti let (dětská koloběžka):",
        cen_skupiny: "Pro větší skupinu, školní výlet a firemní teambuilding (minimálně 15 koloběžek) je možná individuální kalkulace ceny včetně skupinové slevy.<br>V případu zájmu je možné si domluvit zkušený doprovod na koloběžce.",
        cen_vyvoz_t: "Je možné objednat si také vývoz mikrobusem na Kleť.<br><small>Cena je uváděna pro 1 osobu!</small>",
        cen_2os: "2 osoby", cen_3os: "3 osoby", cen_4os: "4 osoby", cen_5os: "5 - 15 osob", cen_vyvoz_min: "* vývoz lze objednat minimálně pro 2 osoby",
        cen_info_1: "Vývoz lze objednat z cílových stanic tras – z Českého Krumlova, Zlaté Koruny a Krasetína. Vývoz je vždy v 10:00, pro maximálně 8 osob a lze objednat v jakémkoli měsíci vyjma června.",
        cen_info_2: "Koloběžku si můžete zapůjčit i na celý den za 350 Kč. Koloběžka je vhodný prostředek na projížďku historickým centrem města a okolí.",
        cen_info_3: "Ceny výletů z jiných míst a kombinované výlety ve spolupráci s půjčovnou lodí a raftů ONTARIO Vám budou obratem zaslány podle Vašich konkrétních požadavků.",
        trasy_vyber: "Vyberte si cíl sjezdu:", trasy_gps_info: "Ztratili jste se? Zapněte si sledování polohy a podívejte se, kde přesně se nacházíte vůči vyznačené trase.", trasy_gps_btn: "Ukázat mou polohu", trasy_offline_title: "Slabý signál na trase!", trasy_offline_text: "V lese a po cestě často vypadává internet. Doporučujeme kliknout na tlačítko níže, otevřít si mapu v aplikaci Mapy.cz a trasu si uložit pro offline použití.", trasy_btn_mapy: "Otevřít navigaci v Mapy.cz",
        footer_part: "PARTNEŘI", footer_kon_t: "Kontakt a Provoz", footer_kon_1: "Provozní doba:", footer_kon_1b: "Duben – říjen",
        footer_kon_2: "Provoz je řízen podle příznivosti počasí a předchozích rezervací. V případě zájmu o půjčení nás prosím kontaktujte. Na telefonický dotaz Vám rádi podáme informace o aktuálních podmínkách a provozu.",
        footer_tel: "Telefon:", footer_mail: "E-mail:", footer_prov: "Provozovatel:", footer_map: "Kde nás najdete", footer_copy: "Všechna práva vyhrazena",
        price_ks: "Kč / ks", price_osoba: "Kč / osoba", curr: "Kč",
        err_empty: "Chyba: Musíte vybrat alespoň jednu koloběžku.", 
        err_kid: "Chyba: K dětské koloběžce musí být vybrána minimálně jedna dospělá nebo střední koloběžka.",
        err_send: "Odesílám rezervaci a bezpečně šifruji data...", err_ok: "🎉 Rezervace úspěšně odeslána! Potvrzení dorazí na e-mail.", err_fail: "Chyba ve formuláři:", err_conn: "Nedaří se spojit se serverem. Zkuste to prosím znovu.",
        promo_badge: "Náš tip na výlet", promo_title: "Zkuste to i po vodě!", promo_text: "Sjeli jste Kleť a přemýšlíte, co dál? Naskočte na raft a užijte si Český Krumlov z hladiny Vltavy. S našimi partnery z ONTARIO to je nezapomenutelný zážitek.", promo_btn: "Přejít na Rafty ONTARIO",
        slide1_title: "Nezapomenutelný sjezd z Kleti", slide1_text: "Užijte si jízdu v CHKO Blanský les s převýšením až 630 metrů.",
        slide2_title: "Zkuste to i po vodě!", slide2_text: "Naskočte na raft a užijte si Český Krumlov z hladiny Vltavy.", slide2_btn: "Přejít na Rafty ONTARIO",
        sticky_text: "K rezervaci získáte 15% slevu na jednodenní nebo noční rafting s ONTARIO!", sticky_btn: "Chci slevu na raft"
    },
    en: {
        nav_uvod: "HOME", nav_onas: "ABOUT US", nav_cenik: "PRICES", nav_trasy: "ROUTES", nav_aktuality: "NEWS", nav_klet: "KLEŤ", nav_kontakt: "CONTACT",
        nav_raft: "Rent a raft", nav_login: "Log in",
        form_title: "Book your ride from Kleť", form_subtitle: "Fill out the form below and we will prepare the scooters.",
        form_jmeno: "Full Name", form_jmeno_ph: "e.g. John Doe", form_email: "E-mail", form_email_ph: "your@email.com",
        form_telefon: "Phone number", form_telefon_ph: "123 456 789", form_trasa: "Destination", form_trasa_ph: "-- Select destination --",
        form_datum: "Date of ride", form_dospele: "Adult scooters", form_stredni: "Medium scooters", form_detske: "Kids scooters",
        form_vyvoz_check: "I am interested in a minibus shuttle to Kleť", form_vyvoz_osoby: "Number of persons (min. 2):",
        form_poznamka: "Note (optional)", form_poznamka_ph: "Leave us a message or special request here...",
        form_promo: "Promo code", form_promo_ph: "Enter 10-char code", btn_odeslat: "Submit Reservation",
        sum_title: "Reservation Summary", sum_jmeno: "Name:", sum_email: "E-mail:", sum_telefon: "Phone:", sum_trasa: "Route:", sum_datum: "Date:",
        sum_dospele: "Adult", sum_stredni: "Medium", sum_detske: "Kids", sum_vyvoz: "Shuttle", sum_osob: "persons", sum_celkem: "Total price:",
        sum_helmy: "Safety helmets", sum_zamky: "Locks",
        sum_note: "* Payment is made on-site in cash or by card.",
        txt_intro: "Come ride a scooter from Kleť and travel through the Blanský les protected area, experiencing an unforgettable ride with a 630m descent.",
        txt_jak_title: "How to rent a scooter", 
        txt_jak_1: "Our stand is located directly below the observation tower next to the restaurant entrance on the top of Kleť. You need an ID card and to agree to ride at your own risk. After that, we hand over helmets, explain the route, and show safe riding techniques. Then you take the scooters and ride down.",
        txt_jak_2: "Younger children aged 5-8 who cannot ride independently can ride accompanied by a parent on one scooter.",
        txt_proc_title: "Why rent scooters from Kleť",
        txt_proc_1: "We are the oldest scooter rental in Bohemia, operating since 2008. We are the only official rental on Kleť. We have extensive experience with individuals, large groups (up to 80 people), school trips, and teambuilding.",
        mod_title: "Our scooter models", mod_d_title: "Adult Scooter", mod_d_desc: "Ideal for off-road and uneven surfaces. Suspension fork, wide tires.",
        mod_s_title: "Medium Scooter", mod_s_desc: "Ideal for off-road and uneven surfaces. Universal model.",
        mod_kid_title: "Kids Scooter", mod_kid_desc: "Ideal combination for terrain and asphalt. Playful machine for 'big kids' and smaller ones.",
        mod_vaha: "Weight:", mod_nosnost: "Capacity:", mod_kola: "Wheels (Front/Rear):", mod_rozmery: "Dimensions (L x H):", mod_naslap: "Footboard:", mod_vyska: "Rider height:", mod_ram: "Frame:",
        akt_title: "News and Weather", akt_pocasi: "Weather", akt_kamera: "Live Stream",
        klet_title: "What the Kleť summit offers (1084 m)",
        klet_rozhledna_t: "Josef's Tower", klet_rozhledna_d: "The oldest stone observation tower in Bohemia (1822). Open 24h via turnstile.",
        klet_chata_t: "Teresa's Cottage", klet_chata_d: "Mountain lodge with an excellent restaurant, built in 1925.",
        klet_hvezda_t: "Kleť Observatory", klet_hvezda_d: "World-famous observatory for tracking asteroids.",
        klet_lanovka_t: "Cable Car", klet_lanovka_d: "Chairlift from Krasetín, operating since 1961.",
        cen_desc: "Prices include scooter rental, safety helmet, and a map.",
        cen_stejna: "Price is the same for everyone", cen_dospela: "Adult (large scooter):", cen_stredni: "Adult (medium scooter):", cen_dite: "Child under 10 (kids scooter):",
        cen_skupiny: "For larger groups (min. 15), an individual price calculation is possible.",
        cen_vyvoz_t: "You can also order a minibus shuttle.<br><small>Price is per person!</small>",
        cen_2os: "2 persons", cen_3os: "3 persons", cen_4os: "4 persons", cen_5os: "5 - 15 persons", cen_vyvoz_min: "* shuttle requires min. 2 persons",
        cen_info_1: "The shuttle departs at 10:00 from Krumlov, Zlatá Koruna, and Krasetín.",
        cen_info_2: "You can rent a scooter for the whole day for 350 CZK.",
        cen_info_3: "Prices for combined trips with ONTARIO rafts on request.",
        trasy_vyber: "Select your destination:", trasy_gps_info: "Lost? Turn on location tracking to see exactly where you are relative to the marked route.", trasy_gps_btn: "Show my location", trasy_offline_title: "Weak signal on the route!", trasy_offline_text: "Internet connection often drops in the forest. We recommend opening the map in the Mapy.cz app using the button below and saving it for offline use.", trasy_btn_mapy: "Open Mapy.cz navigation",
        footer_part: "PARTNERS", footer_kon_t: "Contact and Operations", footer_kon_1: "Opening hours:", footer_kon_1b: "April – October",
        footer_kon_2: "Operations are managed according to weather. Call us for info.",
        footer_tel: "Phone:", footer_mail: "E-mail:", footer_prov: "Operator:", footer_map: "Where to find us", footer_copy: "All rights reserved",
        price_ks: "CZK / pc", price_osoba: "CZK / person", curr: "CZK",
        err_empty: "Error: Please select at least one scooter.", 
        err_kid: "Error: At least one adult or medium scooter is required with a kids scooter.",
        err_send: "Sending and encrypting data...", err_ok: "🎉 Reservation successful! Confirmation sent to your email.", err_fail: "Form Error:", err_conn: "Connection failed. Please try again.",
        promo_badge: "Our Trip Tip", promo_title: "Try the river too!", promo_text: "Rode down Kleť and wondering what's next? Hop on a raft and enjoy Český Krumlov from the Vltava river. With our partners at ONTARIO, it's an unforgettable experience.", promo_btn: "Go to ONTARIO Rafts",
        slide1_title: "Unforgettable Ride from Kleť", slide1_text: "Enjoy a ride through the Blanský les with a 630m descent.",
        slide2_title: "Try the river too!", slide2_text: "Hop on a raft and enjoy Český Krumlov from the Vltava river.", slide2_btn: "Go to ONTARIO Rafts",
        sticky_text: "Get a 15% discount on day or night rafting with your reservation!", sticky_btn: "Get raft discount"
    },
    de: {
        nav_uvod: "STARTSEITE", nav_onas: "ÜBER UNS", nav_cenik: "PREISE", nav_trasy: "ROUTEN", nav_aktuality: "AKTUELL", nav_klet: "KLEŤ", nav_kontakt: "KONTAKT",
        nav_raft: "Floß mieten", nav_login: "Anmelden",
        form_title: "Buchen Sie Ihre Fahrt", form_subtitle: "Füllen Sie das Formular unten aus.",
        form_jmeno: "Vor- und Nachname", form_jmeno_ph: "z.B. Max Mustermann", form_email: "E-Mail", form_email_ph: "ihre@email.com",
        form_telefon: "Telefonnummer", form_telefon_ph: "123 456 789", form_trasa: "Zielroute", form_trasa_ph: "-- Ziel wählen --",
        form_datum: "Fahrdatum", form_dospele: "Erwachsenen-Roller", form_stredni: "Mittlere Roller", form_detske: "Kinder-Roller",
        form_vyvoz_check: "Ich möchte den Kleinbus-Shuttle nutzen", form_vyvoz_osoby: "Personenanzahl (min. 2):",
        form_poznamka: "Hinweis (optional)", form_poznamka_ph: "Hinterlassen Sie uns hier eine Nachricht...",
        form_promo: "Promo-Code", form_promo_ph: "Code eingeben", btn_odeslat: "Reservierung senden",
        sum_title: "Zusammenfassung", sum_jmeno: "Name:", sum_email: "E-Mail:", sum_telefon: "Telefon:", sum_trasa: "Route:", sum_datum: "Datum:",
        sum_dospele: "Erwachsene", sum_stredni: "Mittel", sum_detske: "Kinder", sum_vyvoz: "Shuttle", sum_osob: "Personen", sum_celkem: "Gesamtpreis:",
        sum_helmy: "Schutzhelme", sum_zamky: "Schlösser",
        sum_note: "* Die Zahlung erfolgt vor Ort in bar oder mit Karte.",
        txt_intro: "Kommen Sie und fahren Sie mit dem Roller vom Kleť und erleben Sie eine unvergessliche Fahrt mit 630 m Höhenunterschied.",
        txt_jak_title: "Wie die Vermietung abläuft", 
        txt_jak_1: "Unser Stand befindet sich direkt unter dem Aussichtsturm neben dem Restauranteingang auf dem Kleť. Sie benötigen Ihren Ausweis und stimmen der Fahrt auf eigene Gefahr zu.",
        txt_jak_2: "Jüngere Kinder (5-8 Jahre), die nicht alleine fahren können, können in Begleitung eines Elternteils fahren.",
        txt_proc_title: "Warum Roller bei uns mieten",
        txt_proc_1: "Wir sind der älteste Rollerverleih in Böhmen (seit 2008) und der einzige offizielle Verleih auf dem Kleť. Wir haben viel Erfahrung mit Gruppen und Schulausflügen.",
        mod_title: "Unsere Roller-Modelle", mod_d_title: "Erwachsenen-Roller", mod_d_desc: "Ideal fürs Gelände und unebene Flächen. Federgabel, breite Reifen.",
        mod_s_title: "Mittlerer Roller", mod_s_desc: "Ideal fürs Gelände. Universelles Modell.",
        mod_kid_title: "Kinder-Roller", mod_kid_desc: "Ideale Kombination für Gelände und Asphalt.",
        mod_vaha: "Gewicht:", mod_nosnost: "Tragfähigkeit:", mod_kola: "Räder (Vorne/Hinten):", mod_rozmery: "Abmessungen (L x H):", mod_naslap: "Trittbrettlänge:", mod_vyska: "Körpergröße:", mod_ram: "Rahmen:",
        akt_title: "Nachrichten und Wetter", akt_pocasi: "Wetter", akt_kamera: "Live-Stream",
        klet_title: "Was der Kleť-Gipfel bietet (1084 m)",
        klet_rozhledna_t: "Josef-Turm", klet_rozhledna_d: "Der älteste steinerne Aussichtsturm Böhmens (1822). 24 Stunden geöffnet.",
        klet_chata_t: "Theresienhütte", klet_chata_d: "Berghütte mit hervorragendem Restaurant, erbaut 1925.",
        klet_hvezda_t: "Sternwarte Kleť", klet_hvezda_d: "Weltbekannte Sternwarte zur Beobachtung von Asteroiden.",
        klet_lanovka_t: "Seilbahn", klet_lanovka_d: "Sessellift aus Krasetín, in Betrieb seit 1961.",
        cen_desc: "Die Preise beinhalten Rollermiete, Schutzhelm und eine Karte.",
        cen_stejna: "Der Preis ist für alle gleich", cen_dospela: "Erwachsener (großer Roller):", cen_stredni: "Erwachsener (mittlerer Roller):", cen_dite: "Kind unter 10 Jahren:",
        cen_skupiny: "Für größere Gruppen (min. 15) ist eine individuelle Preiskalkulation möglich.",
        cen_vyvoz_t: "Sie können auch einen Kleinbus-Shuttle bestellen.<br><small>Preis pro Person!</small>",
        cen_2os: "2 Personen", cen_3os: "3 Personen", cen_4os: "4 Personen", cen_5os: "5 - 15 Personen", cen_vyvoz_min: "* Shuttle bestellbar für mind. 2 Personen",
        cen_info_1: "Der Shuttle fährt um 10:00 Uhr von Krumlov, Zlatá Koruna und Krasetín ab.",
        cen_info_2: "Tagesmiete für 350 CZK möglich.",
        cen_info_3: "Preise für Kombiausflüge mit ONTARIO Rafts auf Anfrage.",
        trasy_vyber: "Wählen Sie Ihr Ziel:", trasy_gps_info: "Verlaufen? Schalten Sie die Standortverfolgung ein, um genau zu sehen, wo Sie sich im Verhältnis zur markierten Route befinden.", trasy_gps_btn: "Meinen Standort anzeigen", trasy_offline_title: "Schwaches Signal auf der Strecke!", trasy_offline_text: "Im Wald fällt das Internet oft aus. Wir empfehlen, die Karte in der Mapy.cz-App zu öffnen und für die Offline-Nutzung zu speichern.", trasy_btn_mapy: "Navigation in Mapy.cz öffnen",
        footer_part: "PARTNER", footer_kon_t: "Kontakt und Betrieb", footer_kon_1: "Öffnungszeiten:", footer_kon_1b: "April – Oktober",
        footer_kon_2: "Der Betrieb richtet sich nach dem Wetter und Reservierungen. Bei Interesse rufen Sie uns an.",
        footer_tel: "Telefon:", footer_mail: "E-Mail:", footer_prov: "Betreiber:", footer_map: "Wo Sie uns finden", footer_copy: "Alle Rechte vorbehalten",
        price_ks: "CZK / Stk", price_osoba: "CZK / Person", curr: "CZK",
        err_empty: "Fehler: Bitte wählen Sie mindestens einen Roller aus.", 
        err_kid: "Fehler: Zu einem Kinderroller muss mindestens ein Erwachsenen- oder mittlerer Roller ausgewählt werden.",
        err_send: "Reservierung wird gesendet...", err_ok: "🎉 Reservierung erfolgreich! Bestätigung per E-Mail gesendet.", err_fail: "Formularfehler:", err_conn: "Serververbindung fehlgeschlagen.",
        promo_badge: "Unser Ausflugstipp", promo_title: "Versuchen Sie es auch auf dem Wasser!", promo_text: "Sie sind den Kleť hinuntergefahren und überlegen, was als Nächstes kommt? Steigen Sie auf ein Floß und genießen Sie Český Krumlov von der Moldau aus.", promo_btn: "Zu den ONTARIO-Flößen",
        slide1_title: "Unvergessliche Abfahrt", slide1_text: "Genießen Sie eine Fahrt durch den Blanský les mit 630 m Höhenunterschied.",
        slide2_title: "Versuchen Sie es auch auf dem Wasser!", slide2_text: "Steigen Sie auf ein Floß und genießen Sie Český Krumlov von der Moldau aus.", slide2_btn: "Zu den ONTARIO-Flößen",
        sticky_text: "Erhalten Sie 15% Rabatt auf Tages- oder Nachtrafting mit Ihrer Reservierung!", sticky_btn: "Rabatt auf Floß erhalten"
    }
};

let cenaDospele = 240, cenaStredni = 240, cenaDetske = 190;
let cenaVyvoz2 = 240, cenaVyvoz3 = 220, cenaVyvoz4 = 190, cenaVyvoz5 = 160;
let cenaHelma = 0, cenaZamek = 50; 
let nazevHelma = 'Ochranné přilby';
let nazevZamek = 'Zámky ke koloběžkám';

let currentDiscountProc = 0;
let routesDataMap = {}; 

let currentSlideIndex = 0;
let slideTimer;

window.moveSlide = function(step) {
    showSlide(currentSlideIndex + step);
    resetSlideTimer();
};

window.setSlide = function(index) {
    showSlide(index);
    resetSlideTimer();
};

function showSlide(index) {
    const slides = document.querySelectorAll('.slide');
    const dots = document.querySelectorAll('.slider-dots .dot');
    if (!slides.length) return;
    
    slides.forEach(s => s.classList.remove('active'));
    dots.forEach(d => d.classList.remove('active'));
    
    currentSlideIndex = index;
    if (currentSlideIndex >= slides.length) currentSlideIndex = 0;
    if (currentSlideIndex < 0) currentSlideIndex = slides.length - 1;
    
    slides[currentSlideIndex].classList.add('active');
    dots[currentSlideIndex].classList.add('active');
}

function resetSlideTimer() {
    clearInterval(slideTimer);
    slideTimer = setInterval(() => { window.moveSlide(1); }, 6000); 
}

function renderPrices(lang) {
    const t = translations[lang] || translations['cs'];
    const labels = document.querySelectorAll('.price-label .real-price');
    if(labels[0]) labels[0].innerText = `${cenaDospele} ${t.price_ks}`;
    if(labels[1]) labels[1].innerText = `${cenaStredni} ${t.price_ks}`;
    if(labels[2]) labels[2].innerText = `${cenaDetske} ${t.price_ks}`;

    if(document.getElementById('price_table_dospele')) document.getElementById('price_table_dospele').innerText = `${cenaDospele} ${t.curr}`;
    if(document.getElementById('price_table_stredni')) document.getElementById('price_table_stredni').innerText = `${cenaStredni} ${t.curr}`;
    if(document.getElementById('price_table_detske')) document.getElementById('price_table_detske').innerText = `${cenaDetske} ${t.curr}`;

    if(document.getElementById('label-vyvoz-2')) document.getElementById('label-vyvoz-2').innerText = `${cenaVyvoz2} ${t.price_osoba}`;
    if(document.getElementById('label-vyvoz-3')) document.getElementById('label-vyvoz-3').innerText = `${cenaVyvoz3} ${t.price_osoba}`;
    if(document.getElementById('label-vyvoz-4')) document.getElementById('label-vyvoz-4').innerText = `${cenaVyvoz4} ${t.price_osoba}`;
    if(document.getElementById('label-vyvoz-5')) document.getElementById('label-vyvoz-5').innerText = `${cenaVyvoz5} ${t.price_osoba}`;
    
    if (typeof window.updateSummary === 'function') window.updateSummary();
}

window.changeLanguage = function(lang) {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang] && translations[lang][key]) el.innerHTML = translations[lang][key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (translations[lang] && translations[lang][key]) el.placeholder = translations[lang][key];
    });
    localStorage.setItem('selectedLang', lang);
    renderPrices(lang);
};

function hideSkeletons() {
    document.querySelectorAll('.skeleton-text').forEach(el => el.classList.add('skeleton-hidden'));
    document.querySelectorAll('.real-price').forEach(el => el.classList.remove('skeleton-hidden'));
}

document.addEventListener('DOMContentLoaded', async () => {
    
    showSlide(0);
    resetSlideTimer();

    const promoPopup = document.getElementById('promo-popup');
    const promoClose = document.getElementById('promo-close');

    if (promoPopup && promoClose) {
        window.showPopup = () => {
            if (!promoPopup.classList.contains('show')) {
                promoPopup.classList.remove('hidden');
                void promoPopup.offsetWidth; 
                promoPopup.classList.add('show');
            }
        };

        setTimeout(window.showPopup, 500);
        setInterval(window.showPopup, 5 * 60 * 1000);

        promoClose.addEventListener('click', () => {
            promoPopup.classList.remove('show');
            setTimeout(() => promoPopup.classList.add('hidden'), 400); 
        });

        promoPopup.addEventListener('click', (e) => {
            if (e.target === promoPopup) {
                promoPopup.classList.remove('show');
                setTimeout(() => promoPopup.classList.add('hidden'), 400);
            }
        });
    }

    const stickyBar = document.getElementById('sticky-promo-bar');
    const stickyClose = document.getElementById('sticky-close');
    
    if (stickyBar && stickyClose) {
        if (sessionStorage.getItem('stickyClosed')) {
            stickyBar.classList.add('closed');
        }
        stickyClose.addEventListener('click', () => {
            stickyBar.classList.add('closed');
            sessionStorage.setItem('stickyClosed', 'true');
        });
    }

    const rezervaceForm = document.getElementById('rezervaceForm');
    const vysledekDiv = document.getElementById('vysledekRezervace');

    const dateInput = document.getElementById('datum');
    if (dateInput) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateInput.min = `${yyyy}-${mm}-${dd}`;
    }

    try {
        const [rDospele, rStredni, rDetske, rVyvoz, rPrislusenstvi] = await Promise.all([
            fetch('/api/cenik/dospele').then(res => res.json()),
            fetch('/api/cenik/stredni').then(res => res.json()),
            fetch('/api/cenik/detske').then(res => res.json()),
            fetch('/api/cenik/vyvoz').then(res => res.json()),
            fetch('/api/cenik/prislusenstvi').then(res => res.json())
        ]);

        if (rDospele && rDospele[0]) cenaDospele = rDospele[0].cena;
        if (rStredni && rStredni[0]) cenaStredni = rStredni[0].cena;
        if (rDetske && rDetske[0]) cenaDetske = rDetske[0].cena;
        
        if (rVyvoz) {
            const v2 = rVyvoz.find(p => p.polozka.includes('2 os')); if(v2) cenaVyvoz2 = v2.cena;
            const v3 = rVyvoz.find(p => p.polozka.includes('3 os')); if(v3) cenaVyvoz3 = v3.cena;
            const v4 = rVyvoz.find(p => p.polozka.includes('4 os')); if(v4) cenaVyvoz4 = v4.cena;
            const v5 = rVyvoz.find(p => p.polozka.includes('5') || p.polozka.includes('více')); if(v5) cenaVyvoz5 = v5.cena;
        }

        // PŘÍSLUŠENSTVÍ (Dynamicky se berou první 2 položky, nezáleží na slově)
        if (rPrislusenstvi && rPrislusenstvi.length > 0) {
            cenaHelma = rPrislusenstvi[0].cena;
            nazevHelma = rPrislusenstvi[0].polozka;
            if (rPrislusenstvi.length > 1) {
                cenaZamek = rPrislusenstvi[1].cena;
                nazevZamek = rPrislusenstvi[1].polozka;
            }
        }

        renderPrices(localStorage.getItem('selectedLang') || 'cs');
        hideSkeletons(); 
        if (typeof window.updateSummary === 'function') window.updateSummary();

    } catch (e) {
        console.warn('Nepodařilo se načíst ceník z databáze.');
        hideSkeletons(); 
    }

    const savedLang = localStorage.getItem('selectedLang') || 'cs';
    window.changeLanguage(savedLang);

    const promoInput = document.getElementById('promo_kod');
    const promoMsg = document.createElement('div');
    promoMsg.style.fontSize = '0.85rem';
    promoMsg.style.marginTop = '5px';
    promoMsg.style.fontWeight = 'bold';

    if (promoInput) {
        promoInput.parentNode.appendChild(promoMsg);
        promoInput.addEventListener('change', async (e) => {
            const kod = e.target.value.trim();
            const lang = localStorage.getItem('selectedLang') || 'cs';
            if (kod.length >= 5) {
                try {
                    const res = await fetch(`/api/promo/validate/${kod}`);
                    const data = await res.json();
                    if (data.valid) {
                        currentDiscountProc = data.sleva;
                        promoMsg.style.color = '#10b981';
                        promoMsg.innerText = lang === 'cs' ? `✓ Slevový kód uplatněn! Sleva ${data.sleva} %` : (lang === 'de' ? `✓ Aktionscode angewendet! Rabatt ${data.sleva} %` : `✓ Promo code applied! Discount ${data.sleva} %`);
                    } else {
                        currentDiscountProc = 0;
                        promoMsg.style.color = '#ef4444';
                        promoMsg.innerText = lang === 'cs' ? '❌ Neplatný nebo již použitý kód.' : (lang === 'de' ? '❌ Ungültiger oder bereits verwendeter Code.' : '❌ Invalid or already used code.');
                    }
                } catch(err) {
                    currentDiscountProc = 0;
                }
                window.updateSummary();
            } else if(kod.length === 0) {
                currentDiscountProc = 0;
                promoMsg.innerText = '';
                window.updateSummary();
            }
        });
    }

    const vyvozCheckbox = document.getElementById('vyvoz');
    const vyvozContainer = document.getElementById('vyvoz_osoby_container');
    const vyvozInput = document.getElementById('vyvoz_osob');

    window.updateSummary = function() {
        const lang = localStorage.getItem('selectedLang') || 'cs';
        const t = translations[lang] || translations['cs'];

        const jmeno = document.getElementById('jmeno')?.value || '';
        const email = document.getElementById('email')?.value || '';
        const predvolba = document.getElementById('tel_predvolba')?.value || '';
        const telefon = document.getElementById('telefon')?.value || '';
        const trasaSelect = document.getElementById('trasa');
        const trasa = trasaSelect?.options[trasaSelect.selectedIndex]?.text || '';
        const datum = document.getElementById('datum')?.value || '';

        if(document.getElementById('sum_jmeno')) document.getElementById('sum_jmeno').innerText = jmeno || '-';
        if(document.getElementById('sum_email')) document.getElementById('sum_email').innerText = email || '-';
        if(document.getElementById('sum_telefon')) document.getElementById('sum_telefon').innerText = telefon ? `${predvolba} ${telefon}` : '-';
        if(document.getElementById('sum_trasa')) document.getElementById('sum_trasa').innerText = trasaSelect?.value ? trasa : '-';

        if (datum && document.getElementById('sum_datum')) {
            const [year, month, day] = datum.split('-');
            document.getElementById('sum_datum').innerText = `${parseInt(day)}. ${parseInt(month)}. ${year}`;
        } else if (document.getElementById('sum_datum')) {
            document.getElementById('sum_datum').innerText = '-';
        }

        const pocetDospele = parseInt(document.getElementById('pocet_dospele')?.value) || 0;
        const pocetStredni = parseInt(document.getElementById('pocet_stredni')?.value) || 0;
        const pocetDetske = parseInt(document.getElementById('pocet_detske')?.value) || 0;
        
        const celkemKolobezek = pocetDospele + pocetStredni + pocetDetske;

        const celkemDospele = pocetDospele * cenaDospele;
        const celkemStredni = pocetStredni * cenaStredni;
        const celkemDetske = pocetDetske * cenaDetske;
        
        const platitHelmy = celkemKolobezek * cenaHelma;
        const platitZamky = celkemKolobezek * cenaZamek;

        const maVyvoz = vyvozCheckbox && vyvozCheckbox.checked;
        const pocetVyvoz = parseInt(vyvozInput?.value) || 0;
        let vyvozCenaZaOsobu = 0;
        let celkemVyvoz = 0;

        if (maVyvoz && pocetVyvoz >= 2) {
            if (pocetVyvoz === 2) vyvozCenaZaOsobu = cenaVyvoz2;
            else if (pocetVyvoz === 3) vyvozCenaZaOsobu = cenaVyvoz3;
            else if (pocetVyvoz === 4) vyvozCenaZaOsobu = cenaVyvoz4;
            else if (pocetVyvoz >= 5) vyvozCenaZaOsobu = cenaVyvoz5;
            celkemVyvoz = pocetVyvoz * vyvozCenaZaOsobu;
        }

        function toggleItem(itemId, qty, qtyId, priceId, totalPrice) {
            const item = document.getElementById(itemId);
            if (item) {
                if (qty > 0) {
                    item.style.display = 'flex';
                    item.style.justifyContent = 'space-between';
                    if(document.getElementById(qtyId)) document.getElementById(qtyId).innerText = qty;
                    if(document.getElementById(priceId)) document.getElementById(priceId).innerText = `${totalPrice} ${t.curr}`;
                } else {
                    item.style.display = 'none';
                }
            }
        }

        toggleItem('sum_item_dospele', pocetDospele, 'sum_qty_dospele', 'sum_price_dospele', celkemDospele);
        toggleItem('sum_item_stredni', pocetStredni, 'sum_qty_stredni', 'sum_price_stredni', celkemStredni);
        toggleItem('sum_item_detske', pocetDetske, 'sum_qty_detske', 'sum_price_detske', celkemDetske);

        const itemHelmy = document.getElementById('sum_item_helmy');
        if (itemHelmy) {
            if (celkemKolobezek > 0) {
                itemHelmy.style.display = 'flex';
                itemHelmy.style.justifyContent = 'space-between';
                itemHelmy.querySelector('span:first-child').innerHTML = `${nazevHelma} (<span id="sum_qty_helmy">${celkemKolobezek}</span>x)`;
                itemHelmy.querySelector('span:last-child').innerHTML = cenaHelma > 0 ? `${platitHelmy} ${t.curr}` : `<span style="color: #10b981; font-weight: bold;">ZDARMA</span>`;
            } else {
                itemHelmy.style.display = 'none';
            }
        }

        const itemZamky = document.getElementById('sum_item_zamky');
        if (itemZamky) {
            if (celkemKolobezek > 0) {
                itemZamky.style.display = 'flex';
                itemZamky.style.justifyContent = 'space-between';
                itemZamky.querySelector('span:first-child').innerHTML = `${nazevZamek} (<span id="sum_qty_zamky">${celkemKolobezek}</span>x)`;
                itemZamky.querySelector('span:last-child').innerHTML = cenaZamek > 0 ? `${platitZamky} ${t.curr}` : `<span style="color: #10b981; font-weight: bold;">ZDARMA</span>`;
            } else {
                itemZamky.style.display = 'none';
            }
        }

        const vyvozItem = document.getElementById('sum_item_vyvoz');
        if (vyvozItem) {
            if (maVyvoz && pocetVyvoz >= 2) {
                vyvozItem.style.display = 'flex';
                vyvozItem.style.justifyContent = 'space-between';
                if(document.getElementById('sum_qty_vyvoz')) document.getElementById('sum_qty_vyvoz').innerText = pocetVyvoz;
                if(document.getElementById('sum_price_vyvoz')) document.getElementById('sum_price_vyvoz').innerText = `${celkemVyvoz} ${t.curr}`;
            } else {
                vyvozItem.style.display = 'none';
            }
        }

        const celkovaCenaPuvodni = celkemDospele + celkemStredni + celkemDetske + celkemVyvoz + platitHelmy + (celkemKolobezek > 0 ? platitZamky : 0);
        let celkovaCenaPoSleve = celkovaCenaPuvodni;
        
        if (currentDiscountProc > 0) {
            celkovaCenaPoSleve = Math.round(celkovaCenaPuvodni * (1 - currentDiscountProc / 100));
        }

        const sumTotalPrice = document.getElementById('sum_total_price');
        if (sumTotalPrice) {
            if (currentDiscountProc > 0) {
                sumTotalPrice.innerHTML = `<s style="font-size:1rem; color:#888;">${celkovaCenaPuvodni} ${t.curr}</s> <br> ${celkovaCenaPoSleve} ${t.curr}`;
            } else {
                sumTotalPrice.innerText = `${celkovaCenaPoSleve} ${t.curr}`;
            }
        }
    };

    if (rezervaceForm) {
        const formInputs = rezervaceForm.querySelectorAll('input, select, textarea');
        formInputs.forEach(input => {
            if (input.id !== 'promo_kod') {
                input.addEventListener('input', window.updateSummary);
                input.addEventListener('change', window.updateSummary);
            }
        });
    }

    if (vyvozCheckbox && vyvozContainer) {
        vyvozCheckbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                vyvozContainer.style.display = 'inline-flex';
                vyvozContainer.style.alignItems = 'center';
                vyvozContainer.style.marginLeft = '15px';
                vyvozContainer.style.gap = '10px';
                if (parseInt(vyvozInput.value) < 2) vyvozInput.value = 2;
            } else {
                vyvozContainer.style.display = 'none';
            }
            window.updateSummary();
        });
    }

    if (rezervaceForm) {
        rezervaceForm.addEventListener('submit', async (e) => {
            e.preventDefault(); 
            vysledekDiv.style.display = "block";
            
            const formData = new FormData(rezervaceForm);
            
            const turnstileToken = formData.get('cf-turnstile-response');
            if (!turnstileToken) {
                vysledekDiv.className = "status-zprava error";
                vysledekDiv.innerText = "Prosím potvrďte, že nejste robot (bezpečnostní kontrola Cloudflare).";
                return;
            }

            const pDospele = parseInt(document.getElementById('pocet_dospele').value) || 0;
            const pStredni = parseInt(document.getElementById('pocet_stredni').value) || 0;
            const pDetske = parseInt(document.getElementById('pocet_detske').value) || 0;
            const isVyvoz = formData.get('vyvoz') === 'on';

            const lang = localStorage.getItem('selectedLang') || 'cs';
            const t = translations[lang] || translations['cs'];

            if (pDospele === 0 && pStredni === 0 && pDetske === 0) {
                vysledekDiv.className = "status-zprava error";
                vysledekDiv.innerText = t.err_empty;
                if(window.turnstile) window.turnstile.reset();
                return;
            }

            if (pDetske > 0 && pDospele === 0 && pStredni === 0) {
                vysledekDiv.className = "status-zprava error";
                vysledekDiv.innerText = t.err_kid;
                if(window.turnstile) window.turnstile.reset();
                return;
            }

            const rezervaceData = {
                jmeno: formData.get('jmeno') || '',
                email: formData.get('email') || '',
                predvolba: formData.get('predvolba') || '+420',
                telefon: formData.get('telefon') || '',
                trasa: formData.get('trasa') || '',
                datum: formData.get('datum') || '',
                cas: formData.get('cas') || '', 
                pocet_dospele: pDospele, pocet_stredni: pStredni, pocet_detske: pDetske,
                vyvoz: isVyvoz, vyvoz_osob: isVyvoz ? (parseInt(formData.get('vyvoz_osob')) || 2) : 0,
                poznamka: formData.get('poznamka') || '',
                promo_kod: formData.get('promo_kod') || '',
                turnstileToken: turnstileToken
            };

            vysledekDiv.className = "status-zprava";
            vysledekDiv.innerText = t.err_send;

            try {
                const response = await fetch('/api/rezervace', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'bypass-tunnel-warning': 'true' },
                    body: JSON.stringify(rezervaceData)
                });

                const data = await response.json();

                if (response.ok && data.uspech) {
                    vysledekDiv.className = "status-zprava success";
                    vysledekDiv.innerText = t.err_ok;
                    rezervaceForm.reset(); 
                    window.updateSummary(); 
                    if(window.turnstile) window.turnstile.reset(); 
                    setTimeout(() => { vysledekDiv.style.display = "none"; }, 8000);
                } else {
                    vysledekDiv.className = "status-zprava error";
                    vysledekDiv.innerText = `${t.err_fail} ${data.chyba || 'Neplatná data'}`;
                    if(window.turnstile) window.turnstile.reset(); 
                }
            } catch (error) {
                vysledekDiv.className = "status-zprava error";
                vysledekDiv.innerText = t.err_conn;
                if(window.turnstile) window.turnstile.reset();
            }
        });
    }

    if (!document.getElementById('trasyMap')) return;

    let map = L.map('trasyMap').setView([48.86541, 14.28307], 13);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    let currentPolylineOutline, currentPolyline, currentEndMarker, userMarker, userCircle;
    let isTracking = false;
    let elevationChart = null;
    let chartHoverMarker = null;
    let mapPoiMarkers = [];

    const poiIcon = L.divIcon({
        className: 'poi-marker-custom',
        html: '<i class="fas fa-map-marker-alt" style="color: #0284c7; font-size: 28px; text-shadow: 0px 2px 4px rgba(0,0,0,0.5);"></i>',
        iconSize: [28, 28],
        iconAnchor: [14, 28],
        tooltipAnchor: [14, -14]
    });

    function getDistance(p1, p2) {
        const R = 6371000;
        const dLat = (p2[0] - p1[0]) * Math.PI / 180;
        const dLon = (p2[1] - p1[1]) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(p1[0] * Math.PI / 180) * Math.cos(p2[0] * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }

    window.showRoute = function(routeId, event) {
        if (!routesDataMap || Object.keys(routesDataMap).length === 0) {
            console.warn("Trasy ještě nejsou načtené nebo jsou prázdné.");
            return;
        }

        if (!routesDataMap[routeId]) {
            routeId = Object.keys(routesDataMap)[0];
            if (!routeId) return;
        }

        if (event) {
            document.querySelectorAll('.route-btn').forEach(btn => btn.classList.remove('active'));
            event.currentTarget.classList.add('active');
        }

        if (currentPolylineOutline) map.removeLayer(currentPolylineOutline);
        if (currentPolyline) map.removeLayer(currentPolyline);
        if (currentEndMarker) map.removeLayer(currentEndMarker);
        if (chartHoverMarker) { map.removeLayer(chartHoverMarker); chartHoverMarker = null; }
        
        mapPoiMarkers.forEach(m => map.removeLayer(m));
        mapPoiMarkers = [];

        const route = routesDataMap[routeId];
        
        currentPolylineOutline = L.polyline(route.points.map(p => [p[0], p[1]]), {
            color: '#ffffff', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round'
        }).addTo(map);

        currentPolyline = L.polyline(route.points.map(p => [p[0], p[1]]), {
            color: route.color, weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round'
        }).addTo(map);

        if (route.pois) {
            route.pois.forEach(poi => {
                const marker = L.marker(poi.coords, {icon: poiIcon}).addTo(map);
                marker.bindTooltip(
                    `<div style="font-family: Montserrat, sans-serif; font-size: 13px; color: #111; font-weight: bold;">${poi.name}</div>`, 
                    {permanent: true, direction: 'right', offset: [0, -10], className: 'custom-poi-tooltip'}
                ).openTooltip();
                mapPoiMarkers.push(marker);
            });
        }

        map.fitBounds(currentPolyline.getBounds(), {padding: [40, 40]});
        
        const mapyCzBtn = document.getElementById('mapy-cz-link');
        if (mapyCzBtn && route.link) {
            mapyCzBtn.href = route.link;
        }

        let distances = [];
        let elevations = [];
        let cumDist = 0;

        for (let i = 0; i < route.points.length; i++) {
            if (i > 0) cumDist += getDistance(route.points[i-1], route.points[i]);
            distances.push((cumDist / 1000).toFixed(1)); 
            elevations.push(route.points[i][2]);
        }

        if (elevationChart) elevationChart.destroy();

        const ctx = document.getElementById('elevationChart').getContext('2d');
        elevationChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: distances,
                datasets: [{
                    label: 'Výška (m.n.m.)',
                    data: elevations,
                    borderColor: route.color,
                    backgroundColor: route.color + '33', 
                    borderWidth: 2,
                    fill: true,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    tension: 0.2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: (items) => `Vzdálenost: ${items[0].label} km`,
                            label: (item) => `Výška: ${item.raw} m`
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Vzdálenost (km)', color: '#888' },
                        grid: { color: '#333' },
                        ticks: { color: '#aaa', maxTicksLimit: 10 }
                    },
                    y: {
                        title: { display: true, text: 'Výška (m)', color: '#888' },
                        grid: { color: '#333' },
                        ticks: { color: '#aaa' },
                        min: Math.floor(Math.min(...elevations) / 100) * 100
                    }
                },
                onHover: (event, elements) => {
                    if (elements.length > 0) {
                        const index = elements[0].index;
                        const pt = route.points[index];
                        if (chartHoverMarker) {
                            chartHoverMarker.setLatLng([pt[0], pt[1]]);
                        } else {
                            chartHoverMarker = L.circleMarker([pt[0], pt[1]], {
                                radius: 6, color: '#fff', fillColor: '#0ea5e9', fillOpacity: 1, weight: 2
                            }).addTo(map);
                        }
                    } else if (chartHoverMarker) {
                        map.removeLayer(chartHoverMarker);
                        chartHoverMarker = null;
                    }
                }
            }
        });

        route.points.forEach((pt, index) => {
            const circle = L.circleMarker([pt[0], pt[1]], { radius: 8, opacity: 0, fillOpacity: 0 }).addTo(map);
            mapPoiMarkers.push(circle); 
            
            circle.on('mouseover', () => {
                if (elevationChart) {
                    elevationChart.setActiveElements([{datasetIndex: 0, index: index}]);
                    elevationChart.tooltip.setActiveElements([{datasetIndex: 0, index: index}]);
                    elevationChart.update();
                }
                circle.setStyle({opacity: 1, fillOpacity: 1, fillColor: '#0ea5e9', color: '#fff', weight: 2});
            });
            circle.on('mouseout', () => {
                if (elevationChart) {
                    elevationChart.setActiveElements([]);
                    elevationChart.tooltip.setActiveElements([]);
                    elevationChart.update();
                }
                circle.setStyle({opacity: 0, fillOpacity: 0});
            });
        });
    };

    try {
        const routeResponse = await fetch('/data/routes.json');
        if (!routeResponse.ok) throw new Error("Nelze načíst soubor s trasami");
        routesDataMap = await routeResponse.json();
        
        const dostupneTrasy = Object.keys(routesDataMap);
        if (dostupneTrasy.length > 0) {
            let vychoziTrasa = dostupneTrasy[0];
            if (dostupneTrasy.includes('krasetin')) {
                vychoziTrasa = 'krasetin';
            } else if (dostupneTrasy.includes('cesky_krumlov')) {
                vychoziTrasa = 'cesky_krumlov';
            } else if (dostupneTrasy.includes('krumlov')) {
                vychoziTrasa = 'krumlov';
            }
            window.showRoute(vychoziTrasa, null);
            
            const firstBtn = document.querySelector('.route-btn');
            if(firstBtn) firstBtn.classList.add('active');
        }
    } catch (error) {
        console.error("Chyba při inicializaci mapy:", error);
    }

    const btnLocate = document.getElementById('btn-locate');
    
    btnLocate.addEventListener('click', () => {
        const lang = localStorage.getItem('selectedLang') || 'cs';
        if (!isTracking) {
            map.locate({setView: true, maxZoom: 15, watch: true, enableHighAccuracy: true});
            btnLocate.classList.add('tracking');
            btnLocate.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${lang === 'cs' ? 'Sleduji vaši polohu...' : (lang === 'de' ? 'Standort wird verfolgt...' : 'Tracking your location...')}`;
            isTracking = true;
        } else {
            map.stopLocate();
            btnLocate.classList.remove('tracking');
            btnLocate.innerHTML = `<i class="fas fa-crosshairs"></i> ${lang === 'cs' ? 'Ukázat mou polohu' : (lang === 'de' ? 'Meinen Standort anzeigen' : 'Show my location')}`;
            isTracking = false;
            
            if (userMarker) map.removeLayer(userMarker);
            if (userCircle) map.removeLayer(userCircle);
            userMarker = null; 
            userCircle = null;
        }
    });

    map.on('locationfound', function(e) {
        const lang = localStorage.getItem('selectedLang') || 'cs';
        const radius = e.accuracy / 2; 
        
        if (!userMarker) {
            const userIcon = L.divIcon({
                className: 'user-gps-marker',
                html: '<div style="background-color: #3b82f6; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.5);"></div>',
                iconSize: [22, 22],
                iconAnchor: [11, 11]
            });
            const text = lang === 'cs' ? 'Vy jste zde!' : (lang === 'de' ? 'Sie sind hier!' : 'You are here!');
            userMarker = L.marker(e.latlng, {icon: userIcon}).addTo(map).bindPopup(`<b>${text}</b>`).openPopup();
            userCircle = L.circle(e.latlng, radius, {color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.15}).addTo(map);
        } else {
            userMarker.setLatLng(e.latlng);
            userCircle.setLatLng(e.latlng);
            userCircle.setRadius(radius);
        }
    });

    map.on('locationerror', function(e) {
        const lang = localStorage.getItem('selectedLang') || 'cs';
        const msg = lang === 'cs' ? "Nepodařilo se zjistit vaši polohu. Zkontrolujte, zda máte zapnuté GPS." : (lang === 'de' ? "Standort konnte nicht ermittelt werden. Bitte GPS überprüfen." : "Could not find your location. Please check your GPS.");
        alert(msg);
        btnLocate.classList.remove('tracking');
        btnLocate.innerHTML = `<i class="fas fa-crosshairs"></i> ${lang === 'cs' ? 'Ukázat mou polohu' : (lang === 'de' ? 'Meinen Standort anzeigen' : 'Show my location')}`;
        isTracking = false;
    });

    (function() {
        let deferredPrompt;
        const installBtn = document.getElementById('pwa-install-btn');

        if (!installBtn) {
            return;
        }

        window.addEventListener('beforeinstallprompt', (event) => {
            event.preventDefault();
            deferredPrompt = event;
            installBtn.style.display = 'inline-flex';
        });

        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            deferredPrompt = null;
            installBtn.style.display = 'none';
        });

        window.addEventListener('appinstalled', () => {
            installBtn.style.display = 'none';
            deferredPrompt = null;
        });
    })();

    const emailInput = document.getElementById('email');
    const jmenoInput = document.getElementById('jmeno');

    const formatTrasaLabel = (trasa) => ({
        krasetin: 'Krasetín',
        krumlov: 'Český Krumlov',
        zlata_koruna: 'Zlatá Koruna'
    }[trasa] || trasa);

    const applyPhoneToForm = (telefon) => {
        const predvolbaEl = document.getElementById('tel_predvolba');
        const telefonEl = document.getElementById('telefon');
        if (!telefonEl) return;
        const tel = (telefon || '').trim();
        const prefixes = ['+420', '+421', '+43', '+49'];
        let matched = '+420';
        let number = tel;
        for (const p of prefixes) {
            if (tel.startsWith(p)) {
                matched = p;
                number = tel.slice(p.length).trim();
                break;
            }
        }
        if (predvolbaEl) predvolbaEl.value = matched;
        telefonEl.value = number;
    };

    const renderPublicSuggestions = (dropdown, objednavky, exactMatch = null) => {
        if (!dropdown) return;
        if (!objednavky?.length) {
            dropdown.classList.add('hidden');
            dropdown.innerHTML = '';
            return;
        }
        const exactBanner = exactMatch ? `
            <div onclick="window.applyPublicPreviousOrder(${JSON.stringify(exactMatch).replace(/"/g, '&quot;')})"
                 style="padding: 10px 12px; background: linear-gradient(135deg, #ecfdf5, #d1fae5); border-bottom: 2px solid #34d399; cursor: pointer; font-size: 0.85rem; color: #065f46;">
                <strong>👋 Vítejte zpět, ${exactMatch.jmeno}!</strong>
                <span style="display: block; margin-top: 2px; font-size: 0.78rem;">Klikněte zde pro automatické doplnění údajů z minulé objednávky</span>
            </div>
        ` : '';
        dropdown.innerHTML = `
            <div style="padding: 8px 12px; background: #f0fdf4; border-bottom: 1px solid #bbf7d0; font-size: 0.8rem; color: #166534;">
                ✨ Nalezeny minulé objednávky – klikněte pro doplnění údajů
            </div>
        ` + exactBanner + objednavky.map(o => `
            <div onclick="window.applyPublicPreviousOrder(${JSON.stringify(o).replace(/"/g, '&quot;')})"
                 style="padding: 12px 15px; border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.2s;"
                 onmouseover="this.style.background='#f0f9ff'"
                 onmouseout="this.style.background='white'">
                <div style="font-weight: bold; color: #1e293b;">✓ ${o.jmeno}</div>
                <small style="color: #64748b;">📧 ${o.email} | 📱 ${o.telefon}</small>
                <small style="display: block; color: #94a3b8; margin-top: 3px;">
                    ${formatTrasaLabel(o.trasa)} • ${o.pocet_dospele}D + ${o.pocet_stredni}S + ${o.pocet_detske}K${o.datum ? ` • ${o.datum}` : ''}
                </small>
            </div>
        `).join('');
        dropdown.classList.remove('hidden');
    };

    const searchPreviousOrders = async (params) => {
        const qs = new URLSearchParams(params).toString();
        const response = await fetch(`/api/rezervace/previous?${qs}`);
        const data = await response.json();
        return data.objednavky || [];
    };

    // Inteligentní návrh minulých objednávek pro veřejný formulář
    if (jmenoInput) {
        let debounceTimer;
        const dropdown = document.getElementById('public-suggestions-dropdown');

        const runSearch = (params, nameQuery = null) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(async () => {
                try {
                    const objednavky = await searchPreviousOrders(params);
                    let exact = null;
                    if (nameQuery && objednavky.length === 1 &&
                        objednavky[0].jmeno.toLowerCase().trim() === nameQuery.toLowerCase().trim()) {
                        exact = objednavky[0];
                    }
                    renderPublicSuggestions(dropdown, objednavky, exact);
                } catch (e) {
                    console.error('Chyba při hledání minulých objednávek:', e);
                }
            }, 300);
        };

        jmenoInput.addEventListener('input', () => {
            const value = jmenoInput.value.trim();
            if (value.length < 2) {
                dropdown?.classList.add('hidden');
                return;
            }
            runSearch({ jmeno: value }, value);
        });

        document.addEventListener('click', (e) => {
            const inField = e.target.closest('#jmeno') || e.target.closest('#public-suggestions-dropdown');
            const inEmail = e.target.closest('#email');
            const inTelefon = e.target.closest('#telefon') || e.target.closest('#tel_predvolba');
            if (!inField && !inEmail && !inTelefon) dropdown?.classList.add('hidden');
        });
    }

    const telefonInput = document.getElementById('telefon');
    if (telefonInput) {
        let telDebounce;
        telefonInput.addEventListener('input', () => {
            const digits = telefonInput.value.replace(/\D/g, '');
            if (digits.length < 6) return;
            clearTimeout(telDebounce);
            telDebounce = setTimeout(async () => {
                try {
                    const objednavky = await searchPreviousOrders({ telefon: digits });
                    renderPublicSuggestions(document.getElementById('public-suggestions-dropdown'), objednavky);
                } catch (e) {}
            }, 400);
        });
    }

    if (emailInput) {
        let emailDebounce;
        emailInput.addEventListener('input', () => {
            const value = emailInput.value.trim();
            if (value.length < 4 || !value.includes('@')) return;
            clearTimeout(emailDebounce);
            emailDebounce = setTimeout(async () => {
                try {
                    const objednavky = await searchPreviousOrders({ email: value });
                    renderPublicSuggestions(document.getElementById('public-suggestions-dropdown'), objednavky);
                } catch (e) {}
            }, 400);
        });

        emailInput.addEventListener('blur', () => {
            const emailVal = emailInput.value.trim();
            const jmenoVal = document.getElementById('jmeno')?.value.trim() || '';
            if (emailVal.includes('@') && emailVal.includes('.')) {
                fetch('/api/rezervace/draft', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: emailVal, jmeno: jmenoVal })
                }).catch(() => {});
            }
        }, { once: true });
    }

    window.applyPublicPreviousOrder = function(order) {
        document.getElementById('jmeno').value = order.jmeno;
        document.getElementById('email').value = order.email;
        applyPhoneToForm(order.telefon);

        if (order.trasa) {
            document.getElementById('trasa').value = order.trasa;
        }
        document.getElementById('pocet_dospele').value = order.pocet_dospele || 0;
        document.getElementById('pocet_stredni').value = order.pocet_stredni || 0;
        document.getElementById('pocet_detske').value = order.pocet_detske || 0;

        const vyvozCheckbox = document.getElementById('vyvoz');
        const vyvozContainer = document.getElementById('vyvoz_osoby_container');
        const vyvozInput = document.getElementById('vyvoz_osob');
        if (order.vyvoz && vyvozCheckbox) {
            vyvozCheckbox.checked = true;
            if (vyvozInput) vyvozInput.value = order.vyvoz_osob || 2;
            if (vyvozContainer) {
                vyvozContainer.style.display = 'inline-flex';
                vyvozContainer.style.alignItems = 'center';
                vyvozContainer.style.marginLeft = '15px';
                vyvozContainer.style.gap = '10px';
            }
        }

        document.getElementById('public-suggestions-dropdown')?.classList.add('hidden');

        if (window.updateSummary) window.updateSummary();
    };
});
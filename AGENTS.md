# Advent for Love — frontend

## Regula principală

Advent for Love este o aplicație comercială cu calendare de tip Advent pentru mai multe evenimente de pe parcursul anului. Obiectivul este să atragem cât mai mulți clienți plătitori.

Ghidează deciziile de design și implementare după acest obiectiv. Vizitatorii trebuie să înțeleagă rapid ce cumpără și de ce merită prețul. Pune accent pe un design vizual îngrijit, interacțiuni memorabile și animații fluide. Păstrează experiența rapidă și ușor de folosit inclusiv pe telefon.

Pentru orice decizie de produs, design sau tehnologie, aplică următoarele ponderi de prioritate:

- **80% — atragerea clienților plătitori.** Vizează o ofertă clară, o demonstrație convingătoare pe mobil și cât mai puțini pași pentru crearea și cumpărarea cadoului.
- **20% — diferențierea față de competitori.** Caută moduri originale de a personaliza cadoul și de a face deschiderea surprizelor memorabilă, fără să complici experiența.

## Oferta comercială

- Publicul principal este internațional, inclusiv din Statele Unite. România este o piață secundară. Afișează prețurile și percepe plățile în euro în toate țările.

- Site-ul este exclusiv în engleză. Brand internațional fără promovarea originii românești sau asocieri cu afaceri românești.
- Fără conturi, abonamente sau calendare gratuite. Plată unică per calendar (6–7 zile 2,50 €, 8–24 de zile inclusiv 3,50 €, peste 24 de zile 5,00 €) prin Stripe cu email, după finalizarea personalizării.

## Creare și acces

- Editorul include previzualizare interactivă completă, independentă de restricțiile de dată. Fără câmpuri pentru numele partenerilor, fotografie de copertă sau dedicație generală.
- Numele calendarului este unic în aplicație. Backendul va valida unicitatea și va trimite parola generată prin email după plată. Nu afișa parola generată în interfață.
- „Create calendar” include crearea unui calendar nou și accesul la editarea unuia existent prin nume și parolă. La redeschidere, folosește automat tema salvată, fără selector. Fără pagină separată „Enter calendar”. Reține sesiunea creatorului în browser fără a salva parola în clar. „Exit calendar” la baza paginii șterge datele locale de acces.
- Destinatarul deschide direct calendarul doar pentru vizualizare, fără autentificare, printr-un link cu identificator unic lung trimis prin email de backend.
- Salvează automat progresul în browser înainte de plată, astfel încât creatorul să poată relua editarea ulterior.
- Calendarul se închide la miezul nopții după ultima zi, conform fusului orar și stării furnizate de backend. Afișează „This calendar is not available anymore.” când accesul a expirat.
- Frontendul folosește backendul pentru autentificare, checkout Stripe și accesul destinatarului. Datele simulate sunt permise în testele automate.
- Ziua curentă se deschide la apăsare. Zilele viitoare sunt blocate. Zilele trecute rămân accesibile. Păstrează vizibil deschise zilele deja deschise și afișează surpriza mărită la reapăsare.
- Christmas 1–24 decembrie, Valentine's Day 1–14 februarie, International Women's Day 1–8 martie, Birthday și Anniversary câte 7 zile până la eveniment inclusiv, Just Because întreaga lună selectată (28–31 zile).
- New Year's Calendar (`new-year`) are 6 zile, din 27 decembrie până pe 1 ianuarie inclusiv. Selectorul începe întotdeauna cu anul curent + 1. Anul selectat este anul în care se încheie calendarul. Pentru 2027, surprizele au indicii 0–5, iar ultima zi și câmpul `end` de la checkout corespund datei `2027-01-01`.

## Identitate vizuală și texte

- Fără săgeți pe butoane. La fiecare deschidere amestecă zilele cu crypto.getRandomValues, păstrând ultima zi în centru cu inima originală a temei. Completează grila cu piese decorative fără numere.

- Fotografiile personale au ramă adaptivă, păstrează proporțiile originale fără decupare sau fundal de umplere. Apăsarea pe fotografie nu activează zoom sau afișare pe tot ecranul.

- Baza aplicației este albă cu roșu intens și auriu închis cu umbră fină pe alb în locul textului burgundiu. Calendarele își păstrează culorile proprii. Folosește materialele din assets/brand ca referință. Footer complet roșu, fără imagine decorativă. Culori vii în toate temele. Biblioteca internă de teme păstrează structura HTML, geometria vizuală și interacțiunile comune.

- Creează o identitate vizuală proprie pentru Advent for Love, potrivită unui produs comercial. Evită aspectul generic al site-urilor generate cu ChatGPT. Alege compoziția, tipografia și animațiile în funcție de cadou și de ocazie.
- Folosește texte scurte și naturale. Dacă imaginea, interacțiunea sau denumirea butonului explică deja acțiunea, elimină explicația redundantă.
- Evită etichetele decorative precum „01” și „02” pe fotografii sau secțiuni. Păstrează numerele cu rol practic, cum sunt zilele calendarului.

## Comunicare

Răspunde concis, strict la ce întreabă utilizatorul. Evită justificările și recomandările suplimentare nesolicitate.

## Limite tehnice

- Site multipagină cu pagini HTML distincte, fără SPA. Home are o animație de încărcare pe alb cu petale care formează o inimă și câte o imagine de prezentare pentru fiecare tip de calendar. Toate aceste imagini au raport 1:1 și dimensiuni identice de 1000 × 1000 px. Meniul hamburger din stânga deschide un panou cu Home, Services, Pricing și Terms & Conditions. Services prezintă tipurile de calendare, iar Pricing prezintă tarifele separat. Folosește Cambria, Georgia, serif.

- Mobile-first. Proiectează mai întâi pentru telefon, adaptează interfața la tabletă și desktop și verifică fluxurile principale atât pe mobil, cât și pe desktop. Toate funcțiile trebuie să fie accesibile și cu mouse-ul și tastatura.

- Folosește HTML semantic, CSS și JavaScript nativ organizat în module ES. Fără framework-uri. Păstrează codul simplu de citit și de modificat de către proprietarul proiectului.
- Poți alege biblioteci JavaScript punctuale când simplifică implementarea. Pentru animații, începe cu CSS și Web Animations API.
- Lucrează exclusiv la frontend în acest proiect. Backendul este gestionat separat.
- Păstrează site-ul compatibil cu găzduirea statică pe GitHub Pages, inclusiv atunci când este publicat într-un subdirector.
- Permite adaptarea calendarului la evenimente diferite, fără a limita produsul la Crăciun.

- Folosește auriu metalic cu reflexii pe titluri. La biletele răzuibile elimină doar stratul atins, fără prag de dezvăluire automată. Rama rămâne vizibilă.

- Surprizele deschise folosesc modele grafice distincte pe tip de conținut, comune tuturor calendarelor, în roșu, alb și auriu. Voucherul urmează modelul gv.jpg cu fundă roșie pe carton alb, iar ultima zi are animație dedicată indiferent de tipul surprizei.
- Mesajele vocale se înregistrează direct din browser cu microfonul, fără opțiune de încărcare audio.
- Previzualizarea surprizei rămâne în editor, la dimensiunea cardului. Repetă animația în același loc, fără mod pe tot ecranul.

export const DIFF={Easy:{xp:10,col:0x5ee7ff,css:'#5ee7ff',r:0},Medium:{xp:25,col:0xa98bff,css:'#a98bff',r:1},Hard:{xp:60,col:0xffc24b,css:'#ffc24b',r:2}};
export const CONF=['Low','Medium','High'],CONFV={Low:1,Medium:2,High:3};
export const INT=[3,7,21,45,90];
export const RANKS=[['Intern',0],['SDE-1',400],['SDE-2',1200],['Senior SDE',2500],['Staff Engineer',4500],['Principal',8000]];
export const W=(n,lat,lon,lm)=>({n,lat,lon,lm:lm.split('|')});
export const WORK=[
W('Hyderabad',17.39,78.49,'Hussain Sagar|Birla Mandir|Necklace Road|Chowmahalla Palace|Golconda Fort|HITEC City|Qutb Shahi Tombs|Charminar'),
W('Singapore',1.29,103.85,'Clarke Quay|Chinatown|Raffles Hotel|Merlion|Esplanade|Supertree Grove|Gardens by the Bay|Marina Bay Sands'),
W('Sydney',-33.87,151.21,'Bondi Beach|The Rocks|Darling Harbour|Luna Park|Barangaroo|Royal Botanic Garden|Harbour Bridge|Opera House'),
W('Seoul',37.57,126.98,'Bukchon Village|Myeongdong|Gangnam|Cheonggyecheon|Gyeongbokgung|Banpo Bridge|Lotte World Tower|N Seoul Tower'),
W('Tokyo',35.68,139.69,'Harajuku|Akihabara|Shibuya Crossing|Senso-ji|Meiji Shrine|Roppongi Hills|Tokyo Skytree|Tokyo Tower'),
W('Dubai',25.2,55.27,'Gold Souk|Dubai Creek|Jumeirah Beach|Dubai Mall|Palm Jumeirah|Museum of the Future|Burj Al Arab|Burj Khalifa'),
W('Berlin',52.52,13.4,'East Side Gallery|Museum Island|Checkpoint Charlie|Potsdamer Platz|Berlin Cathedral|Reichstag Dome|TV Tower|Brandenburg Gate'),
W('Stockholm',59.33,18.07,'Södermalm|Djurgården|Vasa Museum|Royal Palace|Ericsson Globe|Archipelago Pier|Gamla Stan|City Hall'),
W('Amsterdam',52.37,4.9,'Jordaan|Vondelpark|Dam Square|Anne Frank House|Zaanse Schans Windmills|A\'DAM Tower|Canal Ring|Rijksmuseum'),
W('Paris',48.86,2.35,'Le Marais|Montmartre|Notre-Dame|Louvre|La Défense|Sacré-Cœur|Arc de Triomphe|Eiffel Tower'),
W('Munich',48.14,11.58,'Viktualienmarkt|Englischer Garten|Hofbräuhaus|Nymphenburg Palace|BMW Welt|Olympic Tower|Allianz Arena|Marienplatz'),
W('Dublin',53.35,-6.26,'Temple Bar|St Stephen\'s Green|Ha\'penny Bridge|Trinity College|Guinness Storehouse|Docklands|Samuel Beckett Bridge|The Spire'),
W('London',51.51,-0.13,'Camden Market|Notting Hill|Borough Market|British Museum|London Eye|Big Ben|The Shard|Tower Bridge'),
W('Zurich',47.37,8.54,'Bahnhofstrasse|Niederdorf|Lindenhof|Lake Zurich|Uetliberg|Prime Tower|Fraumünster|Grossmünster'),
W('Toronto',43.65,-79.38,'Kensington Market|Distillery District|Harbourfront|Casa Loma|Rogers Centre|Royal Ontario Museum|Toronto Islands|CN Tower'),
W('New York',40.71,-74.0,'Central Park|Times Square|High Line|Brooklyn Bridge|Grand Central|One World Trade|Statue of Liberty|Empire State Building'),
W('Seattle',47.61,-122.33,'Pike Place Market|Gum Wall|Fremont Troll|Kerry Park|Chihuly Garden|The Spheres|Mount Rainier|Space Needle'),
W('San Francisco',37.77,-122.42,'Painted Ladies|Lombard Street|Fisherman\'s Wharf|Chinatown|Alcatraz|Salesforce Tower|Transamerica Pyramid|Golden Gate Bridge')];
export const DREAM=[
{id:'bali',n:'Bali',lat:-8.34,lon:115.09,lm:['Tanah Lot','Ubud rice terraces','Uluwatu cliffs'],req:'Keep a 7-day streak',prog:s=>[s.best,7]},
{id:'bangkok',n:'Bangkok & Phuket',lat:13.75,lon:100.5,lm:['Wat Arun','Grand Palace','Phi Phi islands'],req:'Solve 50 problems',prog:s=>[s.solved,50]},
{id:'kyoto',n:'Kyoto & Mount Fuji',lat:35.01,lon:135.77,lm:['Fushimi Inari gates','Kinkaku-ji','Fuji at sunrise'],req:'Pass 25 customs checks',prog:s=>[s.passes,25]},
{id:'moscow',n:'Moscow & St Petersburg',lat:55.75,lon:37.62,lm:['St Basil\'s Cathedral','Red Square','The Hermitage'],req:'Clear your first Hard Final Round',prog:s=>[s.hardFinals,1]}];

export const TZ={Hyderabad:'Asia/Kolkata',Singapore:'Asia/Singapore',Sydney:'Australia/Sydney',Seoul:'Asia/Seoul',Tokyo:'Asia/Tokyo',Dubai:'Asia/Dubai',Berlin:'Europe/Berlin',Stockholm:'Europe/Stockholm',Amsterdam:'Europe/Amsterdam',Paris:'Europe/Paris',Munich:'Europe/Berlin',Dublin:'Europe/Dublin',London:'Europe/London',Zurich:'Europe/Zurich',Toronto:'America/Toronto',Vancouver:'America/Vancouver',Austin:'America/Chicago','New York':'America/New_York',Seattle:'America/Los_Angeles','San Francisco':'America/Los_Angeles',Bali:'Asia/Makassar','Bangkok & Phuket':'Asia/Bangkok','Kyoto & Mount Fuji':'Asia/Tokyo','Moscow & St Petersburg':'Europe/Moscow'};

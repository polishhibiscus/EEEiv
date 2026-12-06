const places = {
  kottayam: { name:"Kottayam", point:[9.594177,76.532168], leg:"himsagar", day:0 },
  agra: { name:"Agra", point:[27.157992,77.990153], leg:"agra-dausa", day:2, heroDay:3 },
  dausa: { name:"Dausa", point:[26.900047,76.330336], leg:"swarn", day:3 },
  jaisalmer: { name:"Jaisalmer", point:[26.91655,70.928239], leg:"runicha", day:4, heroDay:5 },
  delhi: { name:"Delhi", point:[28.661816,77.228356], leg:"delhi-manali", day:6 },
  manali: { name:"Manali", point:[32.2433,77.1892], leg:"manali-kasol", day:7, heroDay:8 },
  kasol: { name:"Kasol", point:[32.0103,77.3142], leg:"kasol-delhi", day:9 },
  ernakulam: { name:"Ernakulam", point:[9.969542,76.290672], leg:"millennium", day:13 }
};

const legs = [
  {id:"himsagar", from:"kottayam", to:"agra", mode:"rail", date:"22–24 Jan", day:"Days 00–02", dayIndex:0, image:"himsagar", number:"16317", name:"Himsagar Express", dep:{station:"Kottayam",code:"KTYM",time:"19:05",date:"Fri 22 Jan",isoDate:"2027-01-22"}, arr:{station:"Agra Cantt",code:"AGC",time:"16:50",date:"Sun 24 Jan",isoDate:"2027-01-24"}, duration:"45 h 45 min", booking:"Mon 23 Nov 2026", bookingShort:"23 Nov", bookingDate:"20261123", fares:[985,2345,2445], notes:"Friday service from Kottayam. The train starts at Kanyakumari at 14:15. Two nights on board.", berth:"/seats/himsagar"},
  {id:"agra-dausa", from:"agra", to:"dausa", mode:"road", date:"25 Jan", day:"Day 03", dayIndex:3, image:"taj", name:"Agra to Dausa", dep:{station:"Agra",code:null,time:"Evening",date:"Mon 25 Jan",isoDate:"2027-01-25"}, arr:{station:"Dausa Junction",code:"DO",time:"Before 21:14",date:"Mon 25 Jan",isoDate:"2027-01-25"}, duration:"About 3 h · 150 km", notes:"Visit the Taj Mahal and Agra Fort before the drive. Board the overnight train at Dausa Junction."},
  {id:"swarn", from:"dausa", to:"jaisalmer", mode:"rail", date:"25–26 Jan", day:"Days 03–04", dayIndex:3, image:"sam", number:"12249", name:"Swarn Nagari Express", dep:{station:"Dausa Junction",code:"DO",time:"21:14",date:"Mon 25 Jan",isoDate:"2027-01-25"}, arr:{station:"Jaisalmer",code:"JSM",time:"09:00",date:"Tue 26 Jan",isoDate:"2027-01-26"}, duration:"11 h 46 min", booking:"Thu 26 Nov 2026", bookingShort:"26 Nov", bookingDate:"20261126", fares:[440,null,1095], notes:"Runs daily. Stops at Delhi Cantt at 17:59 before reaching Dausa. No 3E coach.", berth:"/seats/swarn"},
  {id:"sam-loop", from:"jaisalmer", to:"jaisalmer", route:"Jaisalmer → Sam Dunes → Jaisalmer", mode:"road", date:"26–27 Jan", day:"Days 04–05", dayIndex:4, image:"sam", name:"Sam Dunes & Kuldhara", dep:{station:"Jaisalmer",code:null,time:"After 09:00",date:"Tue 26 Jan",isoDate:"2027-01-26"}, arr:{station:"Jaisalmer",code:null,time:"Before 19:00",date:"Wed 27 Jan",isoDate:"2027-01-27"}, duration:"Local road loop", notes:"Drive out to the Sam camp. Return via Kuldhara for the fort and Gadisar Lake before the Runicha Express."},
  {id:"runicha", from:"jaisalmer", to:"delhi", mode:"rail", date:"27–28 Jan", day:"Days 05–06", dayIndex:5, image:"jaisalmer", number:"14088", name:"Runicha Express", dep:{station:"Jaisalmer",code:"JSM",time:"19:00",date:"Wed 27 Jan",isoDate:"2027-01-27"}, arr:{station:"Delhi Junction",code:"DLI",time:"10:35",date:"Thu 28 Jan",isoDate:"2027-01-28"}, duration:"15 h 35 min", booking:"Sat 28 Nov 2026", bookingShort:"28 Nov", bookingDate:"20261128", fares:[480,null,1225], notes:"The train also stops at Delhi Cantt at 09:34. The group plan shows Delhi Junction as the arrival. Packed dinner included on Day 05.", berth:"/seats/runicha", berthWaitlisted:true},
  {id:"delhi-manali", from:"delhi", to:"manali", route:"Delhi → Kullu → Manali", mode:"bus", date:"28–29 Jan", day:"Days 06–07", dayIndex:6, image:"kullu", name:"Overnight bus to Manali", dep:{station:"Delhi",code:null,time:"After dinner",date:"Thu 28 Jan",isoDate:"2027-01-28"}, arr:{station:"Kullu, then Manali",code:null,time:"Morning in Kullu",date:"Fri 29 Jan",isoDate:"2027-01-29"}, duration:"About 12–13 h · 530 km", notes:"Overnight AC pushback bus. The itinerary shows breakfast and rafting in Kullu, then a 40 km drive to Manali."},
  {id:"manali-kasol", from:"manali", to:"kasol", route:"Manali → Snow point → Kasol", mode:"road", date:"30 Jan", day:"Day 08", dayIndex:8, image:"snow", name:"Snow point & Kasol", dep:{station:"Manali",code:null,time:"After breakfast",date:"Sat 30 Jan",isoDate:"2027-01-30"}, arr:{station:"Kasol riverside camp",code:null,time:"Evening",date:"Sat 30 Jan",isoDate:"2027-01-30"}, duration:"Manali to Kasol · about 2.5 h / 75 km", notes:"Visit Solang Valley and, if conditions allow, travel through the Atal Tunnel to Sissu or Koksar. The map shows the Sissu route and the Koksar alternative."},
  {id:"kasol-local", from:"kasol", to:"kasol", route:"Kasol → Manikaran → Kasol", mode:"road", date:"31 Jan", day:"Day 09", dayIndex:9, image:"kasol", name:"Parvati Valley", dep:{station:"Kasol",code:null,time:"After breakfast",date:"Sun 31 Jan",isoDate:"2027-01-31"}, arr:{station:"Kasol",code:null,time:"Before dinner",date:"Sun 31 Jan",isoDate:"2027-01-31"}, duration:"Local road & walking stops", notes:"The road line shows Manikaran Sahib. Chalal is a riverside walk from Kasol. The market and cafés follow before the evening bus."},
  {id:"kasol-delhi", from:"kasol", to:"delhi", mode:"bus", date:"31 Jan–1 Feb", day:"Days 09–10", dayIndex:9, image:"kasol", name:"Overnight bus to Delhi", dep:{station:"Kasol",code:null,time:"After dinner",date:"Sun 31 Jan",isoDate:"2027-01-31"}, arr:{station:"Delhi",code:null,time:"Morning",date:"Mon 1 Feb",isoDate:"2027-02-01"}, duration:"About 11–12 h · 520 km", notes:"Overnight AC pushback bus. After sightseeing on Monday, the group is dropped at Hazrat Nizamuddin late at night."},
  {id:"millennium", from:"delhi", to:"ernakulam", mode:"rail", date:"2–4 Feb", day:"Days 11–13", dayIndex:11, image:"himalaya", number:"12646", name:"Millennium Express", dep:{station:"Hazrat Nizamuddin",code:"NZM",time:"05:10",date:"Tue 2 Feb",isoDate:"2027-02-02"}, arr:{station:"Ernakulam Junction",code:"ERS",time:"03:10",date:"Thu 4 Feb",isoDate:"2027-02-04"}, duration:"46 h", booking:"Fri 4 Dec 2026", bookingShort:"04 Dec", bookingDate:"20261204", fares:[1045,null,2560], notes:"Tuesday service. Late-night station drop follows Day 10 in Delhi, ahead of the 05:10 departure. Two nights on board.", berth:"/seats/millennium"}
];
const legsById = Object.fromEntries(legs.map(leg => [leg.id, leg]));
const stopIds = Object.keys(places);
const trip = {
  year: 2027,
  startDate: legsById.himsagar.dep.isoDate,
  endDate: legsById.millennium.arr.isoDate,
  startLabel: legsById.himsagar.dep.date.slice(4),
  endLabel: legsById.millennium.arr.date.slice(4).padStart(6, '0'),
};

const days = [
  {day:"00", date:"Fri 22 Jan", title:"Leave Kottayam", intro:"Himsagar Express · first night on board", place:"kottayam", legs:["himsagar"], image:"himsagar", meals:[0,0,0], sleep:"Himsagar Express", steps:["Report at Kottayam station at the time given by the tour lead.",`Board ${legsById.himsagar.name} ${legsById.himsagar.number} at ${legsById.himsagar.dep.time}.`], tip:"Keep toiletries, a shawl, snacks and regular medication in a small bag at your berth."},
  {day:"01", date:"Sat 23 Jan", title:"North on the rails", intro:"A full day on the Himsagar Express", place:"kottayam", legs:["himsagar"], image:"himsagar", meals:[0,0,0], sleep:"Himsagar Express", steps:["Spend the day on board heading north.","The train reaches Agra Cantt the following afternoon."], tip:"Keep food and water for the journey. Secure your main bag under the berth."},
  {day:"02", date:"Sun 24 Jan", title:"Arrive in Agra", intro:"Station pickup · hotel · evening at leisure", place:"agra", legs:["himsagar"], image:"agra-fort", meals:[0,0,1], sleep:"Hotel in Agra", steps:[`Arrive at ${legsById.himsagar.arr.station} at ${legsById.himsagar.arr.time} and meet the group pickup.`,"Check in, freshen up and rest after the train ride.","Dinner and overnight at the hotel."], tip:"The next day includes sightseeing, a drive and a night train."},
  {day:"03", date:"Mon 25 Jan", title:"The Taj, then west", intro:"Taj Mahal · Agra Fort · Dausa night train", place:"agra", legs:["agra-dausa","swarn"], image:"taj", meals:[1,1,0], sleep:"Swarn Nagari Express", steps:["Breakfast and hotel checkout.","Visit the Taj Mahal and Agra Fort. Lunch, then a factory outlet if time allows.","Drive to Dausa Junction, about 150 km / 3 hours.",`Board ${legsById.swarn.name} ${legsById.swarn.number} at ${legsById.swarn.dep.time}.`], tip:"Taj Mahal museum entry is paid separately onsite."},
  {day:"04", date:"Tue 26 Jan", title:"Into the Thar", intro:"Sam Dunes · camel safari · desert camp", place:"jaisalmer", legs:["swarn","sam-loop"], image:"sam", meals:[0,1,1], sleep:"Desert camp with pool, Sam Dunes", steps:[`Arrive at ${legsById.swarn.arr.station} at ${legsById.swarn.arr.time} and head for Sam Sand Dunes.`,"Check in to the desert camp. Lunch and pool time.","Take a sunset camel safari before the cultural programme, campfire and dinner."], tip:"Carry a cap or scarf, sunglasses, closed shoes and a warm layer for the campfire."},
  {day:"05", date:"Wed 27 Jan", title:"The Golden City", intro:"Jeep safari · Kuldhara · Jaisalmer Fort · Gadisar", place:"jaisalmer", legs:["sam-loop","runicha"], image:"jaisalmer", meals:[1,0,1], sleep:"Runicha Express", steps:["Sunrise jeep safari, then breakfast and checkout at camp.","Visit Kuldhara, Jaisalmer Fort and Gadisar Lake.",`Drop at ${legsById.runicha.dep.station} station for ${legsById.runicha.name} ${legsById.runicha.number} at ${legsById.runicha.dep.time}.`], tip:"Dinner is packed before boarding. Lunch is at your own expense."},
  {day:"06", date:"Thu 28 Jan", title:"Delhi, first pass", intro:"Industrial visit · Jama Masjid · India Gate", place:"delhi", legs:["runicha","delhi-manali"], image:"delhi", meals:[0,1,1], sleep:"Overnight bus to Manali", steps:[`Arrive at ${legsById.runicha.arr.station} at ${legsById.runicha.arr.time}. Group pickup and freshen-up.`,"Industrial visit, followed by lunch.","Visit Jama Masjid and India Gate. Dinner in Delhi.","Take the overnight bus towards Manali."], tip:"Dress formally and carry your college ID for the industrial visit. Timing depends on the company."},
  {day:"07", date:"Fri 29 Jan", title:"Kullu & Manali", intro:"Beas rafting · Hadimba Temple · Mall Road", place:"manali", legs:["delhi-manali"], image:"kullu", meals:[1,1,1], sleep:"Hotel in Manali", steps:["Reach Kullu for breakfast. River rafting on the Beas if conditions allow.","Continue to Manali, about 40 km / 1.5 hours, and check in.","After lunch visit Hadimba Temple and the Tibetan Monastery, then shop on Mall Road.","Return to the hotel for dinner."], tip:"Rafting is included and weather-dependent. Paragliding is optional and paid separately."},
  {day:"08", date:"Sat 30 Jan", title:"Snow to the Parvati Valley", intro:"Atal Tunnel · Solang Valley · Kasol camp", place:"kasol", legs:["manali-kasol"], image:"snow", meals:[1,0,1], sleep:"Riverside camp, Kasol", steps:["Breakfast and checkout in Manali.","Visit the snow point via Atal Tunnel, at Sissu or Koksar depending on conditions. Stop at Solang Valley.","Drive to Kasol, about 75 km / 2.5 hours from Manali.","Campfire, barbecue and dinner by the Parvati River."], tip:"Atal Tunnel access is weather-dependent. The tour plan calls for an alternative if it closes. Lunch is at your own expense."},
  {day:"09", date:"Sun 31 Jan", title:"A day in Kasol", intro:"Chalal trek · Manikaran Sahib · Kasol market", place:"kasol", legs:["kasol-local","kasol-delhi"], image:"kasol", meals:[1,0,1], sleep:"Overnight bus to Delhi", steps:["Breakfast and checkout, then the riverside trek to Chalal.","Visit Manikaran Sahib Gurudwara and the hot springs.","Explore Kasol market and cafés. Try siddu, thukpa or Israeli dishes at your own expense.","Dinner, then the overnight bus to Delhi."], tip:"Carry cash for smaller shops and food stops in the valley."},
  {day:"10", date:"Mon 1 Feb", title:"Delhi, second pass", intro:"Qutub Minar · Humayun’s Tomb · Sarojini Market", place:"delhi", legs:["kasol-delhi","millennium"], image:"qutub", meals:[1,1,0], sleep:"Late-night station drop at Hazrat Nizamuddin", steps:["Reach Delhi in the morning. Freshen up and have breakfast.","Visit Qutub Minar. Lunch, then Humayun’s Tomb.","Evening shopping at Sarojini Market or an alternate market.","Late-night drop at Hazrat Nizamuddin station."], tip:"Sarojini Market usually closes on Mondays. The organiser will arrange an alternative if needed."},
  {day:"11", date:"Tue 2 Feb", title:"The train home", intro:"Millennium Express · early departure from Delhi", place:"delhi", legs:["millennium"], image:"himsagar", meals:[0,0,0], sleep:"Millennium Express", steps:[`Board ${legsById.millennium.name} ${legsById.millennium.number} at ${legsById.millennium.dep.station} at ${legsById.millennium.dep.time}.`,"Settle in for two nights on the southbound train."], tip:"Be ready after the late-night drop. The train runs on Tuesdays only."},
  {day:"12", date:"Wed 3 Feb", title:"South on the rails", intro:"A full day on the Millennium Express", place:"ernakulam", legs:["millennium"], image:"himsagar", meals:[0,0,0], sleep:"Millennium Express", steps:["Spend the day on board.","Pack before bed for the early arrival at Ernakulam Junction."], tip:"Meals are at your own expense on the return train."},
  {day:"13", date:"Thu 4 Feb", title:"Arrive in Ernakulam", intro:`${legsById.millennium.arr.time} at ${legsById.millennium.arr.station} · tour ends`, place:"ernakulam", legs:["millennium"], image:"himalaya", meals:[0,0,0], sleep:"Tour ends", steps:[`Arrive at ${legsById.millennium.arr.station} at ${legsById.millennium.arr.time}.`,"Collect your luggage and continue with your own onward arrangements."], tip:"The tour finishes in Ernakulam."}
];
const localStops = {
  "agra-dausa": [
    ["Taj Mahal", 27.1751, 78.0421], ["Agra Fort", 27.1795, 78.0211]
  ],
  "sam-loop": [
    ["Sam Sand Dunes", 26.8302, 70.5196], ["Kuldhara", 26.8745, 70.7873], ["Jaisalmer Fort", 26.9121, 70.9127], ["Gadisar Lake", 26.9068, 70.9251]
  ],
  "delhi-manali": [["Kullu", 31.957, 77.1095], ["Hadimba Temple", 32.2484, 77.1805]],
  "manali-kasol": [
    ["Solang Valley", 32.3160, 77.1520], ["Atal Tunnel · south portal", 32.3667, 77.1336], ["Sissu snow point", 32.4781, 77.1296], ["Koksar alternative", 32.4127, 77.2453]
  ],
  "kasol-local": [["Chalal", 32.0097, 77.3057], ["Manikaran Sahib", 32.0273, 77.3458]]
};
const isClockTime = time => /^\d{2}:\d{2}$/.test(time);

function scheduleEvent(day) {
  const dayLegs = day.legs.map(id => legsById[id]);
  const endpoints = dayLegs.flatMap(leg => [
    { kind: "Departure", ...leg.dep }, { kind: "Arrival", ...leg.arr },
  ]).filter(endpoint => endpoint.date === day.date);
  const event = endpoints.find(endpoint => isClockTime(endpoint.time)) ?? endpoints[0];
  if (event) return event;

  const train = dayLegs.find(leg => leg.mode === "rail");
  if (day.sleep === train?.name) return { station: train.name, time: "On board" };
  return { station: places[day.place].name };
}

export { trip, stopIds, places, legs, legsById, days, localStops, isClockTime, scheduleEvent };

// Intermediate rail calls are ordered between the booked departure and arrival.
const intermediateRailCalls = {
  himsagar: [
    ["ERN", "Ernakulam Town", "20:40", "20:45"],
    ["AWY", "Aluva (Alwaye)", "21:10", "21:12"],
    ["TCR", "Thrisur", "22:02", "22:05"],
    ["OTP", "Ottappalam", "23:19", "23:20"],
    ["PGT", "Palakkad", "23:47", "23:50"],
    ["CBE", "Coimbatore Jn", "01:15", "01:20"],
    ["TUP", "Tiruppur", "02:03", "02:05"],
    ["ED", "Erode Jn", "03:00", "03:05"],
    ["SA", "Salem Jn", "03:55", "04:00"],
    ["JTJ", "Jolarpettai", "05:58", "06:00"],
    ["KPD", "Katpadi Jn", "07:15", "07:20"],
    ["CTO", "Chittoor", "08:04", "08:05"],
    ["TPTY", "Tirupati", "09:05", "09:10"],
    ["RU", "Renigunta Jn", "09:30", "09:40"],
    ["GDR", "Gudur Jn", "10:53", "10:55"],
    ["NLR", "Nellore", "11:23", "11:25"],
    ["OGL", "Ongole", "12:59", "13:00"],
    ["TEL", "Tenali Jn", "14:29", "14:30"],
    ["BZA", "Vijayawada Jn", "15:05", "15:15"],
    ["KMT", "Khammam", "16:49", "16:50"],
    ["WL", "Warangal", "18:13", "18:15"],
    ["RDM", "Ramagundam", "20:04", "20:05"],
    ["BPQ", "Balharshah", "22:15", "22:20"],
    ["CD", "Chandrapur Maharashtra", "22:35", "22:37"],
    ["SEGM", "Sevagram", "00:23", "00:25"],
    ["NGP", "Nagpur", "01:40", "01:45"],
    ["ET", "Itarsi Jn", "07:20", "07:30"],
    ["BPL", "Bhopal  Jn", "09:05", "09:10"],
    ["VGLJ", "Virangana Lakshmibai Jhansi Jn", "13:25", "13:33"],
    ["GWL", "Gwalior Jn", "14:40", "14:42"],
    ["DHO", "Dhaulpur", "16:10", "16:12"],
  ],
  swarn: [
    ["JP", "Jaipur", "22:30", "22:40"],
    ["FL", "Phulera Jn", "23:33", "23:35"],
    ["NAC", "Nawa City", "00:13", "00:15"],
    ["KMNC", "Kuchaman City", "00:29", "00:31"],
    ["MKN", "Makrana Jn", "00:44", "00:47"],
    ["DNA", "Degana Jn", "01:17", "01:20"],
    ["MTD", "Merta Road Jn", "01:49", "01:54"],
    ["JU", "Jodhpur Jn", "03:40", "04:00"],
    ["OSN", "Osiyan", "05:19", "05:21"],
    ["MWT", "Marwar Lohwat", "05:55", "05:57"],
    ["PLCJ", "Phalodi Jn", "06:12", "06:17"],
    ["RDRA", "Ramdevra", "07:01", "07:04"],
    ["AQG", "Ashapura Gomat", "07:16", "07:18"],
  ],
  runicha: [
    ["AQG", "Ashapura Gomat", "20:08", "20:10"],
    ["RDRA", "Ramdevra", "20:21", "20:24"],
    ["PLCJ", "Phalodi Jn", "21:10", "21:15"],
    ["MWT", "Marwar Lohwat", "21:41", "21:43"],
    ["OSN", "Osiyan", "22:18", "22:21"],
    ["JU", "Jodhpur Jn", "23:40", "00:05"],
    ["RKB", "Raika Bagh", "00:23", "00:25"],
    ["MTD", "Merta Road Jn", "01:50", "01:55"],
    ["DNA", "Degana Jn", "02:27", "02:30"],
    ["MKN", "Makrana Jn", "03:02", "03:05"],
    ["KMNC", "Kuchaman City", "03:26", "03:28"],
    ["NAC", "Nawa City", "03:42", "03:44"],
    ["FL", "Phulera Jn", "04:40", "04:45"],
    ["RNW", "Renwal", "05:13", "05:15"],
    ["RGS", "Ringas Jn", "05:41", "05:44"],
    ["SMPR", "Shri Madhopur", "05:54", "05:56"],
    ["KAWT", "Kanwat", "06:10", "06:12"],
    ["NMK", "Nim Ka Thana", "06:31", "06:33"],
    ["DBLA", "Dabla", "06:53", "06:55"],
    ["NNL", "Narnaul", "07:15", "07:17"],
    ["AEL", "Ateli", "07:30", "07:32"],
    ["RE", "Rewari", "08:33", "08:35"],
    ["GGN", "Gurgaon", "09:15", "09:17"],
    ["DEC", "Delhi Cantt", "09:34", "09:36"],
  ],
  millennium: [
    ["MTJ", "Mathura Jn", "06:40", "06:45"],
    ["AGC", "Agra Cantt", "07:20", "07:25"],
    ["GWL", "Gwalior Jn", "09:41", "09:43"],
    ["VGLJ", "Virangana Lakshmibai Jhansi Jn", "11:15", "11:23"],
    ["BINA", "Bina Jn", "13:35", "13:40"],
    ["BPL", "Bhopal  Jn", "15:15", "15:20"],
    ["ET", "Itarsi Jn", "17:10", "17:20"],
    ["BZU", "Betul", "19:00", "19:02"],
    ["NGP", "Nagpur", "21:50", "21:55"],
    ["BPQ", "Balharshah", "01:15", "01:20"],
    ["WL", "Warangal", "04:23", "04:25"],
    ["BZA", "Vijayawada Jn", "07:55", "08:05"],
    ["GDR", "Gudur Jn", "12:13", "12:15"],
    ["RU", "Renigunta Jn", "13:30", "13:40"],
    ["TPTY", "Tirupati", "14:10", "14:15"],
    ["CTO", "Chittoor", "15:29", "15:30"],
    ["KPD", "Katpadi Jn", "16:35", "16:40"],
    ["JTJ", "Jolarpettai", "17:58", "18:00"],
    ["SA", "Salem Jn", "19:17", "19:20"],
    ["ED", "Erode Jn", "20:15", "20:25"],
    ["TUP", "Tiruppur", "21:08", "21:10"],
    ["CBE", "Coimbatore Jn", "22:12", "22:15"],
    ["PGT", "Palakkad", "23:42", "23:45"],
    ["TCR", "Thrisur", "00:55", "00:58"],
    ["AWY", "Aluva (Alwaye)", "01:50", "01:52"],
  ],
};

export function railCalls(legId) {
  const { dep, arr } = legsById[legId];
  return [
    { code: dep.code, station: dep.station, arrival: null, departure: dep.time },
    ...intermediateRailCalls[legId].map(([code, station, arrival, departure]) => ({ code, station, arrival, departure })),
    { code: arr.code, station: arr.station, arrival: arr.time, departure: null },
  ];
}

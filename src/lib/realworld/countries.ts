/**
 * Real-world country baseline, generated from the World Bank WDI API
 * (api.worldbank.org/v2) on 2026-12-14: population (SP.POP.TOTL),
 * GDP in current US$ billions (NY.GDP.MKTP.CD) and GDP per capita
 * (NY.GDP.PCAP.CD), yearly 2019-2025, plus capital, coordinates,
 * region and income level. Aggregates are excluded; territories
 * with a 2022 population are kept. Regenerate with
 * scripts/fetch-worldbank.py.
 *
 * series rows are [year, population, gdpBnUsd, gdpPerCapitaUsd].
 */
import type { RwCountry } from "./types";

export const RW_COUNTRIES: RwCountry[] = [
	{
		code: "AFG",
		iso2: "af",
		name: "Afghanistan",
		capital: "Kabul",
		lat: 34.5228,
		lon: 69.1761,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Low income",
		series: [
			[2019, 37856121, 18.799, 497],
			[2020, 39068979, 19.956, 511],
			[2021, 40000412, 14.26, 356],
			[2022, 40578842, 14.497, 357],
			[2023, 41454761, 17.152, 414],
			[2024, 42647492, 17.779, 417],
			[2025, 43844111, null, null]
		]
	},
	{
		code: "ALB",
		iso2: "al",
		name: "Albania",
		capital: "Tirane",
		lat: 41.3317,
		lon: 19.8172,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 2567801, 15.585, 6069],
			[2020, 2528480, 15.241, 6028],
			[2021, 2489762, 18.032, 7242],
			[2022, 2451636, 19.017, 7757],
			[2023, 2411658, 23.491, 9741],
			[2024, 2377128, 27.037, 11374],
			[2025, 2349580, 30.54, 12998]
		]
	},
	{
		code: "DZA",
		iso2: "dz",
		name: "Algeria",
		capital: "Algiers",
		lat: 36.7397,
		lon: 3.05097,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Upper middle income",
		series: [
			[2019, 43294546, 193.46, 4468],
			[2020, 44042091, 164.873, 3744],
			[2021, 44761099, 186.231, 4161],
			[2022, 45477389, 225.582, 4960],
			[2023, 46164219, 247.924, 5370],
			[2024, 46814308, 269.322, 5753],
			[2025, 47435312, 287.031, 6051]
		]
	},
	{
		code: "ASM",
		iso2: "as",
		name: "American Samoa",
		capital: "Pago Pago",
		lat: -14.2846,
		lon: -170.691,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 50209, 0.647, 12886],
			[2020, 49761, 0.721, 14489],
			[2021, 49225, 0.75, 15236],
			[2022, 48342, 0.871, 18017],
			[2023, 47521, null, null],
			[2024, 46765, null, null],
			[2025, 46029, null, null]
		]
	},
	{
		code: "AND",
		iso2: "ad",
		name: "Andorra",
		capital: "Andorra la Vella",
		lat: 42.5075,
		lon: 1.5218,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 76474, 3.155, 41258],
			[2020, 77380, 2.891, 37361],
			[2021, 78364, 3.325, 42426],
			[2022, 79705, 3.381, 42414],
			[2023, 80856, 3.785, 46812],
			[2024, 81938, 4.044, 49357],
			[2025, 82904, 4.501, 54292]
		]
	},
	{
		code: "AGO",
		iso2: "ao",
		name: "Angola",
		capital: "Luanda",
		lat: -8.81155,
		lon: 13.242,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 32375632, 81.194, 2508],
			[2020, 33451132, 58.512, 1749],
			[2021, 34532429, 78.284, 2267],
			[2022, 35635029, 128.234, 3599],
			[2023, 36749906, 106.042, 2886],
			[2024, 37885849, 103.081, 2721],
			[2025, 39040039, 122.175, 3129]
		]
	},
	{
		code: "ATG",
		iso2: "ag",
		name: "Antigua and Barbuda",
		capital: "Saint John's",
		lat: 17.1175,
		lon: -61.8456,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 91364, 1.726, 18896],
			[2020, 91846, 1.412, 15370],
			[2021, 92349, 1.602, 17349],
			[2022, 92840, 1.857, 20003],
			[2023, 93316, 2.054, 22012],
			[2024, 93772, 2.162, 23060],
			[2025, 94209, 2.338, 24819]
		]
	},
	{
		code: "ARG",
		iso2: "ar",
		name: "Argentina",
		capital: "Buenos Aires",
		lat: -34.6118,
		lon: -58.4173,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 44973465, 447.755, 9956],
			[2020, 45191965, 385.741, 8536],
			[2021, 45312281, 486.564, 10738],
			[2022, 45407904, 633.994, 13962],
			[2023, 45538401, 649.462, 14262],
			[2024, 45696159, 638.365, 13970],
			[2025, 45851378, 683.098, 14898]
		]
	},
	{
		code: "ARM",
		iso2: "am",
		name: "Armenia",
		capital: "Yerevan",
		lat: 40.1596,
		lon: 44.509,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 2962500, 13.619, 4597],
			[2020, 2961500, 12.642, 4269],
			[2021, 2962300, 13.879, 4685],
			[2022, 2969200, 19.514, 6572],
			[2023, 2964300, 24.186, 8159],
			[2024, 3033500, 25.955, 8556],
			[2025, 3086700, 29.243, 9474]
		]
	},
	{
		code: "ABW",
		iso2: "aw",
		name: "Aruba",
		capital: "Oranjestad",
		lat: 12.5167,
		lon: -70.0167,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 109203, 3.348, 30654],
			[2020, 108587, 2.461, 22664],
			[2021, 107700, 2.889, 26827],
			[2022, 107310, 3.327, 31001],
			[2023, 107359, 3.747, 34898],
			[2024, 107995, 4.168, 38591],
			[2025, 108785, null, null]
		]
	},
	{
		code: "AUS",
		iso2: "au",
		name: "Australia",
		capital: "Canberra",
		lat: -35.282,
		lon: 149.129,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 25334826, 1398.35, 55195],
			[2020, 25649248, 1333.336, 51983],
			[2021, 25685412, 1560.617, 60759],
			[2022, 26018721, 1695.628, 65170],
			[2023, 26659922, 1734.451, 65058],
			[2024, 27194286, 1757.022, 64610],
			[2025, 27614411, 1798.519, 65130]
		]
	},
	{
		code: "AUT",
		iso2: "at",
		name: "Austria",
		capital: "Vienna",
		lat: 48.2201,
		lon: 16.3798,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 8879920, 442.984, 49886],
			[2020, 8916864, 434.398, 48716],
			[2021, 8955797, 480.466, 53649],
			[2022, 9041851, 473.221, 52337],
			[2023, 9131761, 516.671, 56580],
			[2024, 9177982, 534.791, 58269],
			[2025, 9208163, 579.47, 62930]
		]
	},
	{
		code: "AZE",
		iso2: "az",
		name: "Azerbaijan",
		capital: "Baku",
		lat: 40.3834,
		lon: 49.8932,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 10024283, 48.174, 4806],
			[2020, 10093121, 42.693, 4230],
			[2021, 10137750, 54.825, 5408],
			[2022, 10141756, 78.807, 7771],
			[2023, 10153958, 72.428, 7133],
			[2024, 10202830, 74.426, 7295],
			[2025, 10246996, 75.938, 7411]
		]
	},
	{
		code: "BHS",
		iso2: "bs",
		name: "Bahamas, The",
		capital: "Nassau",
		lat: 25.0661,
		lon: -77.339,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 394675, 13.277, 33640],
			[2020, 395863, 10.363, 26179],
			[2021, 396373, 12.037, 30368],
			[2022, 397538, 13.897, 34957],
			[2023, 399440, 15.271, 38232],
			[2024, 401283, 15.833, 39455],
			[2025, 403033, null, null]
		]
	},
	{
		code: "BHR",
		iso2: "bh",
		name: "Bahrain",
		capital: "Manama",
		lat: 26.1921,
		lon: 50.5354,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 1483756, 40.447, 27260],
			[2020, 1472204, 35.838, 24343],
			[2021, 1504365, 40.84, 27148],
			[2022, 1524693, 46.458, 30471],
			[2023, 1577059, 46.192, 29290],
			[2024, 1588670, 47.211, 29717],
			[2025, 1600366, 48.966, 30597]
		]
	},
	{
		code: "BGD",
		iso2: "bd",
		name: "Bangladesh",
		capital: "Dhaka",
		lat: 23.7055,
		lon: 90.4113,
		region: "South Asia",
		income: "Lower middle income",
		series: [
			[2019, 164913055, 351.232, 2130],
			[2020, 166298024, 373.979, 2249],
			[2021, 167658854, 416.272, 2483],
			[2022, 169384897, 460.132, 2716],
			[2023, 171466990, 437.415, 2551],
			[2024, 173562364, 450.119, 2593],
			[2025, 175686899, 456.319, 2597]
		]
	},
	{
		code: "BRB",
		iso2: "bb",
		name: "Barbados",
		capital: "Bridgetown",
		lat: 13.0935,
		lon: -59.6105,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 281207, 6.167, 21929],
			[2020, 281698, 5.403, 19181],
			[2021, 282147, 5.949, 21084],
			[2022, 282318, 6.887, 24393],
			[2023, 282336, 7.223, 25584],
			[2024, 282467, 7.598, 26897],
			[2025, 282623, 8.017, 28365]
		]
	},
	{
		code: "BLR",
		iso2: "by",
		name: "Belarus",
		capital: "Minsk",
		lat: 53.9678,
		lon: 27.5766,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 9419758, 64.41, 6838],
			[2020, 9379952, 61.372, 6543],
			[2021, 9302585, 69.674, 7490],
			[2022, 9228071, 73.775, 7995],
			[2023, 9178298, 72.479, 7897],
			[2024, 9132629, 78.592, 8606],
			[2025, 9085991, 93.397, 10279]
		]
	},
	{
		code: "BEL",
		iso2: "be",
		name: "Belgium",
		capital: "Brussels",
		lat: 50.8371,
		lon: 4.36761,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 11488980, 536.726, 46717],
			[2020, 11538604, 529.694, 45906],
			[2021, 11586195, 598.522, 51658],
			[2022, 11680210, 591.474, 50639],
			[2023, 11779946, 650.779, 55245],
			[2024, 11858610, 670.983, 56582],
			[2025, 11941781, 725.466, 60750]
		]
	},
	{
		code: "BLZ",
		iso2: "bz",
		name: "Belize",
		capital: "Belmopan",
		lat: 17.2534,
		lon: -88.7713,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 385829, 2.381, 6172],
			[2020, 390812, 2.047, 5239],
			[2021, 395346, 2.429, 6143],
			[2022, 402733, 2.847, 7068],
			[2023, 411106, 3.052, 7425],
			[2024, 417072, 3.204, 7681],
			[2025, 422924, 3.326, 7865]
		]
	},
	{
		code: "BEN",
		iso2: "bj",
		name: "Benin",
		capital: "Porto-Novo",
		lat: 6.4779,
		lon: 2.6323,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 12726755, 14.392, 1131],
			[2020, 13070169, 15.687, 1200],
			[2021, 13413417, 17.688, 1319],
			[2022, 13759501, 17.425, 1266],
			[2023, 14111034, 19.673, 1394],
			[2024, 14462724, 21.483, 1485],
			[2025, 14814460, 24.566, 1658]
		]
	},
	{
		code: "BMU",
		iso2: "bm",
		name: "Bermuda",
		capital: "Hamilton",
		lat: 32.3293,
		lon: -64.706,
		region: "North America",
		income: "High income",
		series: [
			[2019, 64107, 7.423, 115798],
			[2020, 64382, 6.887, 106977],
			[2021, 64648, 7.29, 112765],
			[2022, 64749, 7.768, 119969],
			[2023, 64698, 8.602, 132962],
			[2024, 64636, 9.194, 142250],
			[2025, 64555, null, null]
		]
	},
	{
		code: "BTN",
		iso2: "bt",
		name: "Bhutan",
		capital: "Thimphu",
		lat: 27.5768,
		lon: 89.6177,
		region: "South Asia",
		income: "Lower middle income",
		series: [
			[2019, 764824, 2.736, 3577],
			[2020, 770006, 2.458, 3192],
			[2021, 775442, 2.769, 3571],
			[2022, 780914, 2.898, 3711],
			[2023, 786385, 3.013, 3831],
			[2024, 791524, 3.347, 4228],
			[2025, 796682, 3.579, 4493]
		]
	},
	{
		code: "BOL",
		iso2: "bo",
		name: "Bolivia",
		capital: "La Paz",
		lat: -13.9908,
		lon: -66.1936,
		region: "Latin America & Caribbean",
		income: "Lower middle income",
		series: [
			[2019, 11671386, 49.057, 4203],
			[2020, 11816299, 42.314, 3581],
			[2021, 11937360, 47.878, 4011],
			[2022, 12077154, 50.959, 4219],
			[2023, 12244159, 52.34, 4275],
			[2024, 12413315, 54.881, 4421],
			[2025, 12581843, 64.769, 5148]
		]
	},
	{
		code: "BIH",
		iso2: "ba",
		name: "Bosnia and Herzegovina",
		capital: "Sarajevo",
		lat: 43.8607,
		lon: 18.4214,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 3345533, 20.483, 6122],
			[2020, 3299349, 20.226, 6130],
			[2021, 3244907, 23.673, 7295],
			[2022, 3204802, 24.535, 7656],
			[2023, 3185073, 27.592, 8663],
			[2024, 3164253, 29.737, 9398],
			[2025, 3140095, 32.6, 10382]
		]
	},
	{
		code: "BWA",
		iso2: "bw",
		name: "Botswana",
		capital: "Gaborone",
		lat: -24.6544,
		lon: 25.9201,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 2332083, 16.726, 7172],
			[2020, 2365894, 14.96, 6323],
			[2021, 2401441, 18.75, 7808],
			[2022, 2439892, 20.321, 8329],
			[2023, 2480244, 19.414, 7827],
			[2024, 2521139, 19.286, 7650],
			[2025, 2562122, 19.928, 7778]
		]
	},
	{
		code: "BRA",
		iso2: "br",
		name: "Brazil",
		capital: "Brasilia",
		lat: -15.7801,
		lon: -47.9292,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 207455459, 1873.288, 9030],
			[2020, 208660842, 1476.107, 7074],
			[2021, 209550294, 1670.647, 7973],
			[2022, 210306415, 1951.924, 9281],
			[2023, 211140729, 2191.132, 10378],
			[2024, 211998573, 2185.822, 10311],
			[2025, 212812405, 2279.92, 10713]
		]
	},
	{
		code: "VGB",
		iso2: "vg",
		name: "British Virgin Islands",
		capital: "Road Town",
		lat: 18.431389,
		lon: -64.623056,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 36395, null, null],
			[2020, 37135, null, null],
			[2021, 37809, null, null],
			[2022, 38319, null, null],
			[2023, 38985, null, null],
			[2024, 39471, null, null],
			[2025, 39732, null, null]
		]
	},
	{
		code: "BRN",
		iso2: "bn",
		name: "Brunei Darussalam",
		capital: "Bandar Seri Begawan",
		lat: 4.94199,
		lon: 114.946,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 442680, 13.469, 30427],
			[2020, 447404, 12.006, 26834],
			[2021, 451721, 14.006, 31007],
			[2022, 455370, 16.682, 36633],
			[2023, 458949, 15.095, 32891],
			[2024, 462721, 15.341, 33153],
			[2025, 466330, 15.032, 32235]
		]
	},
	{
		code: "BGR",
		iso2: "bg",
		name: "Bulgaria",
		capital: "Sofia",
		lat: 42.7105,
		lon: 23.3238,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 6616726, 68.511, 10354],
			[2020, 6550696, 70.49, 10761],
			[2021, 6507301, 84.379, 12967],
			[2022, 6465097, 90.511, 14000],
			[2023, 6446596, 102.204, 15854],
			[2024, 6441421, 113.349, 17597],
			[2025, 6433302, 130.777, 20328]
		]
	},
	{
		code: "BFA",
		iso2: "bf",
		name: "Burkina Faso",
		capital: "Ouagadougou",
		lat: 12.3605,
		lon: -1.53395,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 20961952, 16.033, 765],
			[2020, 21478690, 17.725, 825],
			[2021, 21995243, 19.698, 896],
			[2022, 22509038, 18.622, 827],
			[2023, 23025776, 20.106, 873],
			[2024, 23548781, 23.137, 982],
			[2025, 24074580, 27.627, 1148]
		]
	},
	{
		code: "BDI",
		iso2: "bi",
		name: "Burundi",
		capital: "Bujumbura",
		lat: -3.3784,
		lon: 29.3639,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 12255336, 2.872, 234],
			[2020, 12617036, 3.188, 253],
			[2021, 12965481, 3.425, 264],
			[2022, 13321097, 4.021, 302],
			[2023, 13689450, 3.42, 250],
			[2024, 14047786, 3.038, 216],
			[2025, 14390003, 3.365, 234]
		]
	},
	{
		code: "CPV",
		iso2: "cv",
		name: "Cabo Verde",
		capital: "Praia",
		lat: 14.9218,
		lon: -23.5087,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 514104, 2.252, 4381],
			[2020, 514679, 1.822, 3539],
			[2021, 516649, 2.052, 3971],
			[2022, 519741, 2.247, 4323],
			[2023, 522331, 2.505, 4795],
			[2024, 524877, 2.714, 5170],
			[2025, 527326, 3.057, 5796]
		]
	},
	{
		code: "KHM",
		iso2: "kh",
		name: "Cambodia",
		capital: "Phnom Penh",
		lat: 11.5556,
		lon: 104.874,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 16481304, 36.685, 2226],
			[2020, 16725474, 34.818, 2082],
			[2021, 16974305, 36.79, 2167],
			[2022, 17201724, 39.995, 2325],
			[2023, 17423880, 42.336, 2430],
			[2024, 17638801, 46.353, 2628],
			[2025, 17847982, 51.267, 2872]
		]
	},
	{
		code: "CMR",
		iso2: "cm",
		name: "Cameroon",
		capital: "Yaounde",
		lat: 3.8721,
		lon: 11.5174,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 25506095, 39.668, 1555],
			[2020, 26210558, 40.773, 1556],
			[2021, 26915758, 45.012, 1672],
			[2022, 27632771, 44.347, 1605],
			[2023, 28372687, 48.815, 1720],
			[2024, 29123744, 53.297, 1830],
			[2025, 29879337, 58.933, 1972]
		]
	},
	{
		code: "CAN",
		iso2: "ca",
		name: "Canada",
		capital: "Ottawa",
		lat: 45.4215,
		lon: -75.6919,
		region: "North America",
		income: "High income",
		series: [
			[2019, 37618495, 1743.729, 46353],
			[2020, 38028638, 1655.687, 43538],
			[2021, 38239864, 2022.378, 52887],
			[2022, 38950132, 2200.563, 56497],
			[2023, 40049088, 2196.594, 54848],
			[2024, 41262329, 2270.076, 55016],
			[2025, 41651653, 2319.9, 55698]
		]
	},
	{
		code: "CYM",
		iso2: "ky",
		name: "Cayman Islands",
		capital: "George Town",
		lat: 19.3022,
		lon: -81.3857,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 67327, 5.942, 88254],
			[2020, 68684, 5.655, 82339],
			[2021, 70108, 6.061, 86450],
			[2022, 71591, 6.654, 92938],
			[2023, 73038, 7.309, 100065],
			[2024, 74457, 7.765, 104293],
			[2025, 75844, null, null]
		]
	},
	{
		code: "CAF",
		iso2: "cf",
		name: "Central African Republic",
		capital: "Bangui",
		lat: 5.63056,
		lon: 21.6407,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 4944703, 2.221, 449],
			[2020, 5026628, 2.327, 463],
			[2021, 5112100, 2.516, 492],
			[2022, 5098039, 2.383, 467],
			[2023, 5152421, 2.555, 496],
			[2024, 5330690, 2.751, 516],
			[2025, 5513282, 3.066, 556]
		]
	},
	{
		code: "TCD",
		iso2: "td",
		name: "Chad",
		capital: "N'Djamena",
		lat: 12.1048,
		lon: 15.0445,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 16685223, 14.906, 893],
			[2020, 17224679, 14.933, 867],
			[2021, 17828273, 16.872, 946],
			[2022, 18455316, 17.829, 966],
			[2023, 19319064, 18.353, 950],
			[2024, 20299123, 19.907, 981],
			[2025, 21003705, 21.473, 1022]
		]
	},
	{
		code: "CHI",
		iso2: "jg",
		name: "Channel Islands",
		capital: "",
		lat: null,
		lon: null,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 165639, 10.032, 60565],
			[2020, 166235, 9.44, 56786],
			[2021, 166741, 11.158, 66915],
			[2022, 167215, 11.308, 67627],
			[2023, 167691, 12.507, 74586],
			[2024, 168126, null, null],
			[2025, 168466, null, null]
		]
	},
	{
		code: "CHL",
		iso2: "cl",
		name: "Chile",
		capital: "Santiago",
		lat: -33.475,
		lon: -70.6475,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 19197744, 278.308, 14497],
			[2020, 19370624, 254.104, 13118],
			[2021, 19456334, 315.507, 16216],
			[2022, 19553036, 301.099, 15399],
			[2023, 19658835, 335.803, 17082],
			[2024, 19764771, 329.261, 16659],
			[2025, 19859921, 357.371, 17995]
		]
	},
	{
		code: "CHN",
		iso2: "cn",
		name: "China",
		capital: "Beijing",
		lat: 40.0495,
		lon: 116.286,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 1407745000, 14560.167, 10343],
			[2020, 1411100000, 14996.414, 10627],
			[2021, 1412360000, 18201.699, 12887],
			[2022, 1412175000, 18316.765, 12971],
			[2023, 1410710000, 18270.357, 12951],
			[2024, 1408975000, 18729.668, 13293],
			[2025, 1406585000, 19498.039, 13862]
		]
	},
	{
		code: "COL",
		iso2: "co",
		name: "Colombia",
		capital: "Bogota",
		lat: 4.60987,
		lon: -74.082,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 49907985, 323.032, 6473],
			[2020, 50629997, 270.348, 5340],
			[2021, 51188173, 318.525, 6223],
			[2022, 51737944, 345.632, 6680],
			[2023, 52321152, 366.902, 7012],
			[2024, 52886363, 420.504, 7951],
			[2025, 53425635, 457.41, 8562]
		]
	},
	{
		code: "COM",
		iso2: "km",
		name: "Comoros",
		capital: "Moroni",
		lat: -11.6986,
		lon: 43.2418,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 786578, 1.195, 1519],
			[2020, 802163, 1.225, 1527],
			[2021, 818174, 1.299, 1588],
			[2022, 834188, 1.28, 1534],
			[2023, 850387, 1.466, 1724],
			[2024, 866628, 1.61, 1858],
			[2025, 882847, 1.815, 2056]
		]
	},
	{
		code: "COD",
		iso2: "cd",
		name: "Congo, Dem. Rep.",
		capital: "Kinshasa",
		lat: -4.325,
		lon: 15.3222,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 92947442, 46.846, 504],
			[2020, 95989998, 46.692, 486],
			[2021, 99148932, 59.067, 596],
			[2022, 102396968, 70.422, 688],
			[2023, 105789731, 69.844, 660],
			[2024, 109276265, 75.716, 693],
			[2025, 112832473, 91.031, 807]
		]
	},
	{
		code: "COG",
		iso2: "cg",
		name: "Congo, Rep.",
		capital: "Brazzaville",
		lat: -4.2767,
		lon: 15.2662,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 5616661, 13.977, 2488],
			[2020, 5752791, 11.469, 1994],
			[2021, 5892183, 14.826, 2516],
			[2022, 6035104, 15.817, 2621],
			[2023, 6182885, 15.321, 2478],
			[2024, 6332961, 15.72, 2482],
			[2025, 6484437, 16.307, 2515]
		]
	},
	{
		code: "CRI",
		iso2: "cr",
		name: "Costa Rica",
		capital: "San Jose",
		lat: 9.63701,
		lon: -84.0089,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 4999553, 64.754, 12952],
			[2020, 5034320, 62.807, 12476],
			[2021, 5059988, 65.589, 12962],
			[2022, 5081765, 71.001, 13972],
			[2023, 5105525, 87.513, 17141],
			[2024, 5129910, 96.716, 18853],
			[2025, 5152950, 102.905, 19970]
		]
	},
	{
		code: "CIV",
		iso2: "ci",
		name: "Cote d'Ivoire",
		capital: "Yamoussoukro",
		lat: 5.332,
		lon: -4.0305,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 28193009, 60.383, 2142],
			[2020, 28915449, 63.028, 2180],
			[2021, 29639736, 72.795, 2456],
			[2022, 30395002, 70.923, 2333],
			[2023, 31165654, 80.78, 2592],
			[2024, 31934230, 87.113, 2728],
			[2025, 32711547, 99.774, 3050]
		]
	},
	{
		code: "HRV",
		iso2: "hr",
		name: "Croatia",
		capital: "Zagreb",
		lat: 45.8069,
		lon: 15.9614,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 3949390, 61.467, 15564],
			[2020, 3914206, 57.96, 14808],
			[2021, 3878981, 69.002, 17789],
			[2022, 3855641, 71.196, 18466],
			[2023, 3859686, 85.621, 22183],
			[2024, 3866200, 92.982, 24050],
			[2025, 3876200, 105.06, 27104]
		]
	},
	{
		code: "CUB",
		iso2: "cu",
		name: "Cuba",
		capital: "Havana",
		lat: 23.1333,
		lon: -82.3667,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 11202846, 103.428, 9232],
			[2020, 11176354, 107.352, 9605],
			[2021, 11122168, null, null],
			[2022, 11059820, null, null],
			[2023, 11019931, null, null],
			[2024, 10979783, null, null],
			[2025, 10937203, null, null]
		]
	},
	{
		code: "CUW",
		iso2: "cw",
		name: "Curacao",
		capital: "Willemstad",
		lat: null,
		lon: null,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 157441, 3.026, 19221],
			[2020, 155482, 2.534, 16300],
			[2021, 153948, 2.74, 17796],
			[2022, 153321, 3.075, 20057],
			[2023, 154654, 3.281, 21218],
			[2024, 155967, 3.561, 22833],
			[2025, 156263, null, null]
		]
	},
	{
		code: "CYP",
		iso2: "cy",
		name: "Cyprus",
		capital: "Nicosia",
		lat: 35.1676,
		lon: 33.3736,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 1286671, 26.197, 29227],
			[2020, 1302247, 25.555, 28130],
			[2021, 1317309, 30.373, 32938],
			[2022, 1331370, 31.218, 33231],
			[2023, 1344976, 35.075, 36624],
			[2024, 1358282, 37.635, 38674],
			[2025, 1370754, 41.226, 41783]
		]
	},
	{
		code: "CZE",
		iso2: "cz",
		name: "Czechia",
		capital: "Prague",
		lat: 50.0878,
		lon: 14.4205,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 10671870, 256.794, 24063],
			[2020, 10697858, 251.11, 23473],
			[2021, 10505772, 290.973, 27696],
			[2022, 10672118, 301.831, 28282],
			[2023, 10864042, 345.059, 31762],
			[2024, 10905028, 347.083, 31828],
			[2025, 10886878, 391.027, 35917]
		]
	},
	{
		code: "DNK",
		iso2: "dk",
		name: "Denmark",
		capital: "Copenhagen",
		lat: 55.6763,
		lon: 12.5681,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 5814422, 345.401, 59404],
			[2020, 5831404, 355.631, 60985],
			[2021, 5856733, 406.11, 69341],
			[2022, 5903037, 400.114, 67781],
			[2023, 5946952, 404.652, 68044],
			[2024, 5976992, 424.525, 71026],
			[2025, 6009169, 462.527, 76970]
		]
	},
	{
		code: "DJI",
		iso2: "dj",
		name: "Djibouti",
		capital: "Djibouti",
		lat: 11.5806,
		lon: 43.1425,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 1088709, 3.089, 2837],
			[2020, 1105188, 3.144, 2845],
			[2021, 1121248, 3.393, 3026],
			[2022, 1137096, 3.563, 3133],
			[2023, 1152944, 3.898, 3381],
			[2024, 1168722, 4.152, 3553],
			[2025, 1184076, 4.625, 3906]
		]
	},
	{
		code: "DMA",
		iso2: "dm",
		name: "Dominica",
		capital: "Roseau",
		lat: 15.2976,
		lon: -61.39,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 67880, 0.644, 9491],
			[2020, 67573, 0.529, 7828],
			[2021, 67202, 0.563, 8376],
			[2022, 66826, 0.623, 9324],
			[2023, 66510, 0.659, 9913],
			[2024, 66205, 0.689, 10405],
			[2025, 65871, 0.724, 10989]
		]
	},
	{
		code: "DOM",
		iso2: "do",
		name: "Dominican Republic",
		capital: "Santo Domingo",
		lat: 18.479,
		lon: -69.8908,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 10894043, 89.146, 8183],
			[2020, 11008300, 78.547, 7135],
			[2021, 11123476, 94.851, 8527],
			[2022, 11230734, 113.478, 10104],
			[2023, 11331265, 120.456, 10630],
			[2024, 11427557, 124.282, 10876],
			[2025, 11520487, 127.407, 11059]
		]
	},
	{
		code: "ECU",
		iso2: "ec",
		name: "Ecuador",
		capital: "Quito",
		lat: -0.229498,
		lon: -78.5243,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 17340021, 107.596, 6205],
			[2020, 17546065, 95.865, 5464],
			[2021, 17682454, 107.179, 6061],
			[2022, 17823897, 116.133, 6516],
			[2023, 17980083, 120.793, 6718],
			[2024, 18135478, 123.802, 6827],
			[2025, 18289896, 130.321, 7125]
		]
	},
	{
		code: "EGY",
		iso2: "eg",
		name: "Egypt, Arab Rep.",
		capital: "Cairo",
		lat: 30.0982,
		lon: 31.2461,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 107553158, 318.679, 2963],
			[2020, 109315124, 383.818, 3511],
			[2021, 110957008, 424.672, 3827],
			[2022, 112618250, 476.748, 4233],
			[2023, 114535772, 395.926, 3457],
			[2024, 116538258, 389.06, 3338],
			[2025, 118365995, 365.255, 3086]
		]
	},
	{
		code: "SLV",
		iso2: "sv",
		name: "El Salvador",
		capital: "San Salvador",
		lat: 13.7034,
		lon: -89.2073,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 6222318, 26.881, 4320],
			[2020, 6234673, 24.921, 3997],
			[2021, 6255782, 29.043, 4643],
			[2022, 6280319, 31.87, 5075],
			[2023, 6309624, 33.565, 5320],
			[2024, 6338193, 34.88, 5503],
			[2025, 6365503, 36.708, 5767]
		]
	},
	{
		code: "GNQ",
		iso2: "gq",
		name: "Equatorial Guinea",
		capital: "Malabo",
		lat: 3.7523,
		lon: 8.7741,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 1670177, 11.364, 6804],
			[2020, 1716468, 9.894, 5764],
			[2021, 1758786, 12.216, 6946],
			[2022, 1803545, 13.688, 7589],
			[2023, 1847549, 12.542, 6788],
			[2024, 1892516, 13.254, 7004],
			[2025, 1938431, 12.823, 6615]
		]
	},
	{
		code: "ERI",
		iso2: "er",
		name: "Eritrea",
		capital: "Asmara",
		lat: 15.3315,
		lon: 38.9183,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 3240194, null, null],
			[2020, 3291271, null, null],
			[2021, 3350183, null, null],
			[2022, 3409447, null, null],
			[2023, 3470390, null, null],
			[2024, 3535603, null, null],
			[2025, 3607003, null, null]
		]
	},
	{
		code: "EST",
		iso2: "ee",
		name: "Estonia",
		capital: "Tallinn",
		lat: 59.4392,
		lon: 24.7586,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 1326898, 31.874, 24021],
			[2020, 1329522, 31.821, 23934],
			[2021, 1330932, 37.201, 27951],
			[2022, 1348840, 38.227, 28340],
			[2023, 1370286, 41.47, 30264],
			[2024, 1372341, 43.13, 31428],
			[2025, 1366475, 47.031, 34418]
		]
	},
	{
		code: "SWZ",
		iso2: "sz",
		name: "Eswatini",
		capital: "Mbabane",
		lat: -26.5225,
		lon: 31.4659,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 1179874, 4.617, 3913],
			[2020, 1192729, 4.135, 3467],
			[2021, 1206593, 4.807, 3984],
			[2022, 1218917, 4.747, 3894],
			[2023, 1230506, 4.621, 3756],
			[2024, 1242822, 4.859, 3910],
			[2025, 1256174, 5.161, 4108]
		]
	},
	{
		code: "ETH",
		iso2: "et",
		name: "Ethiopia",
		capital: "Addis Ababa",
		lat: 9.02274,
		lon: 38.7468,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 115737383, 91.835, 793],
			[2020, 118917671, 98.677, 830],
			[2021, 122138588, 109.071, 893],
			[2022, 125384287, 123.14, 982],
			[2023, 128691692, 135.874, 1056],
			[2024, 132059767, 149.74, 1134],
			[2025, 135472051, 126.359, 933]
		]
	},
	{
		code: "FRO",
		iso2: "fo",
		name: "Faroe Islands",
		capital: "Torshavn",
		lat: 61.8926,
		lon: -6.91181,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 51790, 3.266, 63071],
			[2020, 52561, 3.272, 62248],
			[2021, 53291, 3.7, 69422],
			[2022, 53903, 3.615, 67069],
			[2023, 54398, 3.943, 72487],
			[2024, 54640, 4.053, 74175],
			[2025, 54900, null, null]
		]
	},
	{
		code: "FJI",
		iso2: "fj",
		name: "Fiji",
		capital: "Suva",
		lat: -18.1149,
		lon: 178.399,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 914899, 5.345, 5842],
			[2020, 914963, 4.228, 4621],
			[2021, 916711, 4.159, 4537],
			[2022, 919422, 4.978, 5414],
			[2023, 924145, 5.477, 5926],
			[2024, 928784, 5.968, 6426],
			[2025, 933154, 6.198, 6642]
		]
	},
	{
		code: "FIN",
		iso2: "fi",
		name: "Finland",
		capital: "Helsinki",
		lat: 60.1608,
		lon: 24.9525,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 5521606, 267.015, 48358],
			[2020, 5529543, 270.0, 48829],
			[2021, 5541017, 294.223, 53099],
			[2022, 5556106, 280.253, 50441],
			[2023, 5583911, 295.192, 52865],
			[2024, 5619911, 298.729, 53156],
			[2025, 5646436, 317.039, 56149]
		]
	},
	{
		code: "FRA",
		iso2: "fr",
		name: "France",
		capital: "Paris",
		lat: 48.8566,
		lon: 2.35097,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 67382061, 2722.794, 40408],
			[2020, 67601110, 2647.926, 39170],
			[2021, 67842811, 2966.434, 43725],
			[2022, 68184457, 2794.788, 40989],
			[2023, 68372286, 3056.251, 44700],
			[2024, 68551653, 3160.443, 46103],
			[2025, 68720337, 3366.316, 48986]
		]
	},
	{
		code: "PYF",
		iso2: "pf",
		name: "French Polynesia",
		capital: "Papeete",
		lat: -17.535,
		lon: -149.57,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 279034, 6.022, 21583],
			[2020, 279209, 5.575, 19966],
			[2021, 279792, 5.995, 21426],
			[2022, 280378, 5.623, 20054],
			[2023, 281118, 6.137, 21832],
			[2024, 281807, 6.324, 22440],
			[2025, 282465, null, null]
		]
	},
	{
		code: "GAB",
		iso2: "ga",
		name: "Gabon",
		capital: "Libreville",
		lat: 0.38832,
		lon: 9.45162,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 2267706, 16.874, 7441],
			[2020, 2322539, 15.342, 6606],
			[2021, 2376722, 19.445, 8181],
			[2022, 2430747, 20.441, 8409],
			[2023, 2484789, 19.388, 7803],
			[2024, 2538952, 20.896, 8230],
			[2025, 2593130, 21.427, 8263]
		]
	},
	{
		code: "GMB",
		iso2: "gm",
		name: "Gambia, The",
		capital: "Banjul",
		lat: 13.4495,
		lon: -16.5885,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 2456844, 1.814, 738],
			[2020, 2515733, 1.812, 720],
			[2021, 2576010, 2.014, 782],
			[2022, 2636470, 2.205, 836],
			[2023, 2697845, 2.382, 883],
			[2024, 2759988, 2.405, 871],
			[2025, 2822093, 2.594, 919]
		]
	},
	{
		code: "GEO",
		iso2: "ge",
		name: "Georgia",
		capital: "Tbilisi",
		lat: 41.71,
		lon: 44.793,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 3720161, 17.638, 4741],
			[2020, 3722716, 16.011, 4301],
			[2021, 3708610, 18.853, 5084],
			[2022, 3712502, 24.985, 6730],
			[2023, 3715483, 30.778, 8284],
			[2024, 3812518, 34.189, 8968],
			[2025, 3935766, 38.144, 9692]
		]
	},
	{
		code: "DEU",
		iso2: "de",
		name: "Germany",
		capital: "Berlin",
		lat: 52.5235,
		lon: 13.4115,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 83092962, 3959.895, 47656],
			[2020, 83160871, 3941.399, 47395],
			[2021, 83196078, 4355.252, 52349],
			[2022, 83177813, 4201.022, 50507],
			[2023, 83287273, 4562.208, 54777],
			[2024, 83516593, 4685.593, 56104],
			[2025, 83491249, 5050.923, 60496]
		]
	},
	{
		code: "GHA",
		iso2: "gh",
		name: "Ghana",
		capital: "Accra",
		lat: 5.57045,
		lon: -0.20795,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 31258945, 68.353, 2187],
			[2020, 31887809, 70.008, 2195],
			[2021, 32518665, 79.514, 2445],
			[2022, 33149152, 73.919, 2230],
			[2023, 33787914, 80.547, 2384],
			[2024, 34427414, 83.289, 2419],
			[2025, 35064272, 114.21, 3257]
		]
	},
	{
		code: "GIB",
		iso2: "gi",
		name: "Gibraltar",
		capital: "",
		lat: null,
		lon: null,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 35494, null, null],
			[2020, 36173, null, null],
			[2021, 36858, null, null],
			[2022, 37609, null, null],
			[2023, 38471, null, null],
			[2024, 39329, null, null],
			[2025, 40126, null, null]
		]
	},
	{
		code: "GRC",
		iso2: "gr",
		name: "Greece",
		capital: "Athens",
		lat: 37.9792,
		lon: 23.7166,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 10721582, 207.306, 19335],
			[2020, 10698599, 191.363, 17887],
			[2021, 10570130, 218.304, 20653],
			[2022, 10437805, 217.99, 20885],
			[2023, 10407351, 242.946, 23344],
			[2024, 10405134, 256.238, 24626],
			[2025, 10413962, 280.636, 26948]
		]
	},
	{
		code: "GRL",
		iso2: "gl",
		name: "Greenland",
		capital: "Nuuk",
		lat: 64.1836,
		lon: -51.7214,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 56225, 2.997, 53309],
			[2020, 56367, 3.09, 54813],
			[2021, 56653, 3.294, 58136],
			[2022, 56661, 3.152, 55635],
			[2023, 56865, 3.327, 58499],
			[2024, 56836, null, null],
			[2025, 56831, null, null]
		]
	},
	{
		code: "GRD",
		iso2: "gd",
		name: "Grenada",
		capital: "Saint George's",
		lat: 12.0653,
		lon: -61.7449,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 115981, 1.213, 10463],
			[2020, 116341, 1.043, 8969],
			[2021, 116688, 1.122, 9617],
			[2022, 116913, 1.224, 10469],
			[2023, 117081, 1.336, 11414],
			[2024, 117207, 1.351, 11529],
			[2025, 117303, 1.42, 12107]
		]
	},
	{
		code: "GUM",
		iso2: "gu",
		name: "Guam",
		capital: "Agana",
		lat: 13.4443,
		lon: 144.794,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 161808, 6.355, 39275],
			[2020, 162158, 5.916, 36483],
			[2021, 163730, 6.234, 38075],
			[2022, 165180, 6.91, 41833],
			[2023, 166506, null, null],
			[2024, 167777, null, null],
			[2025, 168999, null, null]
		]
	},
	{
		code: "GTM",
		iso2: "gt",
		name: "Guatemala",
		capital: "Guatemala City",
		lat: 14.6248,
		lon: -90.5328,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 17103803, 77.172, 4512],
			[2020, 17357325, 77.719, 4478],
			[2021, 17598650, 86.456, 4913],
			[2022, 17847877, 95.61, 5357],
			[2023, 18124838, 104.298, 5754],
			[2024, 18406359, 113.216, 6151],
			[2025, 18687881, 123.306, 6598]
		]
	},
	{
		code: "GIN",
		iso2: "gn",
		name: "Guinea",
		capital: "Conakry",
		lat: 9.51667,
		lon: -13.7,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 13034346, 13.443, 1031],
			[2020, 13371183, 14.089, 1054],
			[2021, 13710513, 17.069, 1245],
			[2022, 14055137, 19.91, 1417],
			[2023, 14405468, 22.408, 1555],
			[2024, 14754785, 25.009, 1695],
			[2025, 15099727, 28.346, 1877]
		]
	},
	{
		code: "GNB",
		iso2: "gw",
		name: "Guinea-Bissau",
		capital: "Bissau",
		lat: 11.8037,
		lon: -15.1804,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 1967696, 1.596, 811],
			[2020, 2013255, 1.705, 847],
			[2021, 2058841, 1.908, 927],
			[2022, 2105529, 1.856, 882],
			[2023, 2153339, 2.077, 964],
			[2024, 2201352, 2.198, 998],
			[2025, 2249515, 2.528, 1124]
		]
	},
	{
		code: "GUY",
		iso2: "gy",
		name: "Guyana",
		capital: "Georgetown",
		lat: 6.80461,
		lon: -58.1548,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 807665, 5.174, 6406],
			[2020, 807481, 5.471, 6776],
			[2021, 815482, 8.041, 9861],
			[2022, 821637, 14.718, 17913],
			[2023, 826353, 16.919, 20474],
			[2024, 831087, 24.663, 29675],
			[2025, 835986, 27.097, 32414]
		]
	},
	{
		code: "HTI",
		iso2: "ht",
		name: "Haiti",
		capital: "Port-au-Prince",
		lat: 18.5392,
		lon: -72.3288,
		region: "Latin America & Caribbean",
		income: "Lower middle income",
		series: [
			[2019, 11105163, 15.016, 1352],
			[2020, 11243848, 14.508, 1290],
			[2021, 11374586, 20.755, 1825],
			[2022, 11503606, 20.113, 1748],
			[2023, 11637398, 19.572, 1682],
			[2024, 11772557, 24.256, 2060],
			[2025, 11906095, 32.077, 2694]
		]
	},
	{
		code: "HND",
		iso2: "hn",
		name: "Honduras",
		capital: "Tegucigalpa",
		lat: 15.1333,
		lon: -87.4667,
		region: "Latin America & Caribbean",
		income: "Lower middle income",
		series: [
			[2019, 9943633, 24.882, 2502],
			[2020, 10119640, 23.352, 2308],
			[2021, 10289877, 28.144, 2735],
			[2022, 10463872, 31.426, 3003],
			[2023, 10644851, 34.356, 3227],
			[2024, 10825703, 36.98, 3416],
			[2025, 11005850, 39.601, 3598]
		]
	},
	{
		code: "HKG",
		iso2: "hk",
		name: "Hong Kong SAR, China",
		capital: "",
		lat: 22.3964,
		lon: 114.109,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 7507900, 363.075, 48359],
			[2020, 7481000, 344.943, 46109],
			[2021, 7413100, 368.954, 49771],
			[2022, 7346100, 358.674, 48825],
			[2023, 7536100, 380.762, 50525],
			[2024, 7524100, 408.369, 54275],
			[2025, 7498900, 427.31, 56983]
		]
	},
	{
		code: "HUN",
		iso2: "hu",
		name: "Hungary",
		capital: "Budapest",
		lat: 47.4984,
		lon: 19.0408,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 9694824, 164.937, 17013],
			[2020, 9670419, 158.468, 16387],
			[2021, 9630932, 183.283, 19031],
			[2022, 9605074, 177.003, 18428],
			[2023, 9592186, 213.03, 22209],
			[2024, 9562065, 222.848, 23305],
			[2025, 9514251, 246.49, 25907]
		]
	},
	{
		code: "ISL",
		iso2: "is",
		name: "Iceland",
		capital: "Reykjavik",
		lat: 64.1353,
		lon: -21.8952,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 360563, 24.986, 69296],
			[2020, 366463, 22.035, 60128],
			[2021, 372520, 26.235, 70425],
			[2022, 382003, 29.176, 76377],
			[2023, 385663, 31.702, 82201],
			[2024, 386506, 33.187, 85863],
			[2025, 392404, 38.583, 98323]
		]
	},
	{
		code: "IND",
		iso2: "in",
		name: "India",
		capital: "New Delhi",
		lat: 28.6353,
		lon: 77.225,
		region: "South Asia",
		income: "Lower middle income",
		series: [
			[2019, 1389030312, 2835.606, 2041],
			[2020, 1402617695, 2674.852, 1907],
			[2021, 1414203896, 3167.271, 2240],
			[2022, 1425423212, 3249.938, 2280],
			[2023, 1438069596, 3500.906, 2434],
			[2024, 1450935791, 3760.813, 2592],
			[2025, 1463865525, 3956.067, 2702]
		]
	},
	{
		code: "IDN",
		iso2: "id",
		name: "Indonesia",
		capital: "Jakarta",
		lat: -6.19752,
		lon: 106.83,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 272489381, 1119.1, 4107],
			[2020, 274814866, 1059.055, 3854],
			[2021, 276758053, 1186.51, 4287],
			[2022, 278830529, 1319.101, 4731],
			[2023, 281190067, 1371.167, 4876],
			[2024, 283487931, 1396.302, 4925],
			[2025, 285721236, 1445.643, 5060]
		]
	},
	{
		code: "IRN",
		iso2: "ir",
		name: "Iran, Islamic Rep.",
		capital: "Tehran",
		lat: 35.6878,
		lon: 51.4447,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Upper middle income",
		series: [
			[2019, 87051648, 347.988, 3997],
			[2020, 87723443, 280.934, 3203],
			[2021, 88455488, 407.351, 4605],
			[2022, 89524246, 422.662, 4721],
			[2023, 90608707, 457.51, 5049],
			[2024, 91567738, 475.252, 5190],
			[2025, 92417681, 362.682, 3924]
		]
	},
	{
		code: "IRQ",
		iso2: "iq",
		name: "Iraq",
		capital: "Baghdad",
		lat: 33.3302,
		lon: 44.394,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Upper middle income",
		series: [
			[2019, 41192171, 233.636, 5672],
			[2020, 42116605, 180.899, 4295],
			[2021, 43071211, 209.692, 4868],
			[2022, 44070551, 287.372, 6521],
			[2023, 45074049, 268.881, 5965],
			[2024, 46042015, 279.641, 6074],
			[2025, 47020774, 254.367, 5410]
		]
	},
	{
		code: "IRL",
		iso2: "ie",
		name: "Ireland",
		capital: "Dublin",
		lat: 53.3441,
		lon: -6.26749,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 4976456, 407.212, 81828],
			[2020, 5039747, 436.009, 86514],
			[2021, 5110585, 530.394, 103783],
			[2022, 5212836, 548.342, 105191],
			[2023, 5311538, 567.373, 106819],
			[2024, 5395790, 609.157, 112895],
			[2025, 5484367, 721.701, 131592]
		]
	},
	{
		code: "IMN",
		iso2: "im",
		name: "Isle of Man",
		capital: "Douglas",
		lat: 54.1509,
		lon: -4.47928,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 83957, 7.315, 87128],
			[2020, 84064, 6.684, 79514],
			[2021, 84106, 7.931, 94300],
			[2022, 84132, 7.431, 88329],
			[2023, 84165, 7.576, 90015],
			[2024, 84160, null, null],
			[2025, 84118, null, null]
		]
	},
	{
		code: "ISR",
		iso2: "il",
		name: "Israel",
		capital: "",
		lat: 31.7717,
		lon: 35.2035,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 9054000, 399.208, 44092],
			[2020, 9215100, 410.909, 44591],
			[2021, 9371400, 489.735, 52258],
			[2022, 9557500, 525.158, 54947],
			[2023, 9849000, 513.393, 52126],
			[2024, 10002200, 542.284, 54217],
			[2025, 10122800, 610.778, 60337]
		]
	},
	{
		code: "ITA",
		iso2: "it",
		name: "Italy",
		capital: "Rome",
		lat: 41.8955,
		lon: 12.4823,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 59729081, 2019.607, 33813],
			[2020, 59438851, 1907.481, 32091],
			[2021, 59133173, 2179.208, 36853],
			[2022, 59013667, 2104.068, 35654],
			[2023, 58984216, 2316.882, 39280],
			[2024, 58952704, 2383.436, 40430],
			[2025, 58915656, 2551.557, 43309]
		]
	},
	{
		code: "JAM",
		iso2: "jm",
		name: "Jamaica",
		capital: "Kingston",
		lat: 17.9927,
		lon: -76.792,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 2823271, 17.026, 6031],
			[2020, 2830739, 15.0, 5299],
			[2021, 2837682, 15.964, 5626],
			[2022, 2839144, 18.814, 6626],
			[2023, 2839786, 21.419, 7542],
			[2024, 2839175, 22.014, 7754],
			[2025, 2837077, 22.705, 8003]
		]
	},
	{
		code: "JPN",
		iso2: "jp",
		name: "Japan",
		capital: "Tokyo",
		lat: 35.67,
		lon: 139.77,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 126633000, 5245.755, 41425],
			[2020, 126261000, 5189.198, 41099],
			[2021, 125681593, 5225.934, 41581],
			[2022, 125124989, 4447.976, 35548],
			[2023, 124516650, 4384.854, 35215],
			[2024, 123975371, 4190.008, 33797],
			[2025, 123366734, 4435.163, 35951]
		]
	},
	{
		code: "JOR",
		iso2: "jo",
		name: "Jordan",
		capital: "Amman",
		lat: 31.9497,
		lon: 35.9263,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Upper middle income",
		series: [
			[2019, 10671891, 48.64, 4558],
			[2020, 10865228, 47.932, 4411],
			[2021, 11066356, 50.703, 4582],
			[2022, 11256263, 53.517, 4754],
			[2023, 11439213, 56.123, 4906],
			[2024, 11552876, 58.618, 5074],
			[2025, 11520684, 61.61, 5348]
		]
	},
	{
		code: "KAZ",
		iso2: "kz",
		name: "Kazakhstan",
		capital: "Astana",
		lat: 51.1879,
		lon: 71.4382,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 19209555, 181.667, 9457],
			[2020, 19482117, 171.082, 8782],
			[2021, 19743603, 197.112, 9984],
			[2022, 20034609, 225.496, 11255],
			[2023, 20330104, 261.84, 12879],
			[2024, 20592571, 291.48, 14155],
			[2025, 20843754, 306.239, 14692]
		]
	},
	{
		code: "KEN",
		iso2: "ke",
		name: "Kenya",
		capital: "Nairobi",
		lat: -1.27975,
		lon: 36.8126,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 51202827, 100.378, 1960],
			[2020, 52217334, 100.658, 1928],
			[2021, 53219166, 109.704, 2061],
			[2022, 54252461, 114.449, 2110],
			[2023, 55339003, 107.501, 1943],
			[2024, 56432944, 120.398, 2133],
			[2025, 57532493, 135.941, 2363]
		]
	},
	{
		code: "KIR",
		iso2: "ki",
		name: "Kiribati",
		capital: "Tarawa",
		lat: 1.32905,
		lon: 172.979,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 123921, 0.217, 1750],
			[2020, 126099, 0.221, 1752],
			[2021, 128377, 0.285, 2224],
			[2022, 130469, 0.271, 2079],
			[2023, 132530, 0.292, 2201],
			[2024, 134518, 0.343, 2551],
			[2025, 136488, 0.349, 2559]
		]
	},
	{
		code: "PRK",
		iso2: "kp",
		name: "Korea, Dem. People's Rep.",
		capital: "Pyongyang",
		lat: 39.0319,
		lon: 125.754,
		region: "East Asia & Pacific",
		income: "Low income",
		series: [
			[2019, 26037632, null, null],
			[2020, 26136312, null, null],
			[2021, 26232534, null, null],
			[2022, 26328845, null, null],
			[2023, 26418204, null, null],
			[2024, 26498823, null, null],
			[2025, 26571036, null, null]
		]
	},
	{
		code: "KOR",
		iso2: "kr",
		name: "Korea, Rep.",
		capital: "Seoul",
		lat: 37.5323,
		lon: 126.957,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 51764822, 1751.046, 33827],
			[2020, 51836239, 1744.07, 33646],
			[2021, 51769539, 1942.314, 37518],
			[2022, 51672569, 1799.363, 34822],
			[2023, 51712619, 1844.801, 35674],
			[2024, 51751065, 1875.388, 36239],
			[2025, 51684564, 1872.375, 36227]
		]
	},
	{
		code: "XKX",
		iso2: "xk",
		name: "Kosovo",
		capital: "Pristina",
		lat: 42.565,
		lon: 20.926,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 1788891, 7.899, 4416],
			[2020, 1790151, 7.734, 4321],
			[2021, 1786079, 9.412, 5270],
			[2022, 1768096, 9.368, 5298],
			[2023, 1682668, 10.467, 6220],
			[2024, 1594353, 11.203, 7027],
			[2025, 1576876, 12.456, 7899]
		]
	},
	{
		code: "KWT",
		iso2: "kw",
		name: "Kuwait",
		capital: "Kuwait City",
		lat: 29.3721,
		lon: 47.9824,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 4442316, 140.856, 31708],
			[2020, 4400267, 111.045, 25236],
			[2021, 4360865, 148.351, 34019],
			[2022, 4589643, 183.502, 39982],
			[2023, 4853420, 165.463, 34092],
			[2024, 4897263, 160.903, 32856],
			[2025, 4865298, 157.209, 32312]
		]
	},
	{
		code: "KGZ",
		iso2: "kg",
		name: "Kyrgyz Republic",
		capital: "Bishkek",
		lat: 42.8851,
		lon: 74.6057,
		region: "Europe & Central Asia",
		income: "Lower middle income",
		series: [
			[2019, 6590211, 9.371, 1422],
			[2020, 6726596, 8.27, 1230],
			[2021, 6851224, 9.249, 1350],
			[2022, 6975220, 12.135, 1740],
			[2023, 7099750, 15.181, 2138],
			[2024, 7221868, 18.162, 2515],
			[2025, 7343064, 22.624, 3081]
		]
	},
	{
		code: "LAO",
		iso2: "la",
		name: "Lao PDR",
		capital: "Vientiane",
		lat: 18.5826,
		lon: 102.177,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 7237636, 18.741, 2589],
			[2020, 7346533, 18.982, 2584],
			[2021, 7453194, 18.827, 2526],
			[2022, 7559007, 15.469, 2046],
			[2023, 7664993, 15.843, 2067],
			[2024, 7769819, 16.503, 2124],
			[2025, 7873046, 18.303, 2325]
		]
	},
	{
		code: "LVA",
		iso2: "lv",
		name: "Latvia",
		capital: "Riga",
		lat: 56.9465,
		lon: 24.1048,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 1913822, 33.1, 17295],
			[2020, 1900449, 33.38, 17564],
			[2021, 1884490, 38.183, 20262],
			[2022, 1879383, 38.003, 20221],
			[2023, 1883710, 42.78, 22710],
			[2024, 1866124, 44.001, 23579],
			[2025, 1847785, 48.619, 26312]
		]
	},
	{
		code: "LBN",
		iso2: "lb",
		name: "Lebanon",
		capital: "Beirut",
		lat: 33.8872,
		lon: 35.5134,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 5794594, 51.606, 8906],
			[2020, 5702398, 31.712, 5561],
			[2021, 5718122, 23.132, 4045],
			[2022, 5744489, 20.992, 3654],
			[2023, 5773493, 20.079, 3478],
			[2024, 5805962, 25.972, 4473],
			[2025, 5849421, null, null]
		]
	},
	{
		code: "LSO",
		iso2: "ls",
		name: "Lesotho",
		capital: "Maseru",
		lat: -29.5208,
		lon: 27.7167,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 2209405, 2.391, 1082],
			[2020, 2235727, 2.054, 919],
			[2021, 2261542, 2.412, 1067],
			[2022, 2286110, 2.355, 1030],
			[2023, 2311472, 2.13, 921],
			[2024, 2337423, 2.391, 1023],
			[2025, 2363325, 2.574, 1089]
		]
	},
	{
		code: "LBR",
		iso2: "lr",
		name: "Liberia",
		capital: "Monrovia",
		lat: 6.30039,
		lon: -10.7957,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 5043721, 3.32, 658],
			[2020, 5149463, 3.176, 617],
			[2021, 5259323, 3.513, 668],
			[2022, 5373294, 4.001, 745],
			[2023, 5493031, 4.39, 799],
			[2024, 5612817, 4.779, 851],
			[2025, 5731206, 5.246, 915]
		]
	},
	{
		code: "LBY",
		iso2: "ly",
		name: "Libya",
		capital: "Tripoli",
		lat: 32.8578,
		lon: 13.1072,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Upper middle income",
		series: [
			[2019, 6951033, 69.254, 9963],
			[2020, 7045399, 46.854, 6650],
			[2021, 7135175, 35.218, 4936],
			[2022, 7223805, 43.246, 5987],
			[2023, 7305659, 44.028, 6027],
			[2024, 7381023, 48.487, 6569],
			[2025, 7458555, 48.099, 6449]
		]
	},
	{
		code: "LIE",
		iso2: "li",
		name: "Liechtenstein",
		capital: "Vaduz",
		lat: 47.1411,
		lon: 9.52148,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 38563, 6.436, 166908],
			[2020, 38901, 6.406, 164671],
			[2021, 39182, 7.913, 201945],
			[2022, 39493, 7.427, 188055],
			[2023, 39846, 8.239, 206781],
			[2024, 40450, 8.906, 220167],
			[2025, 41024, null, null]
		]
	},
	{
		code: "LTU",
		iso2: "lt",
		name: "Lithuania",
		capital: "Vilnius",
		lat: 54.6896,
		lon: 25.2799,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 2811089, 55.122, 19609],
			[2020, 2810369, 57.412, 20429],
			[2021, 2808380, 67.072, 23883],
			[2022, 2831639, 70.64, 24947],
			[2023, 2871585, 80.357, 27983],
			[2024, 2888278, 85.504, 29604],
			[2025, 2888774, 95.21, 32959]
		]
	},
	{
		code: "LUX",
		iso2: "lu",
		name: "Luxembourg",
		capital: "Luxembourg",
		lat: 49.61,
		lon: 6.1296,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 620001, 69.872, 112697],
			[2020, 630419, 73.671, 116860],
			[2021, 640064, 86.387, 134966],
			[2022, 653103, 80.802, 123720],
			[2023, 666430, 88.789, 133231],
			[2024, 677012, 93.28, 137782],
			[2025, 686970, 101.158, 147252]
		]
	},
	{
		code: "MAC",
		iso2: "mo",
		name: "Macao SAR, China",
		capital: "",
		lat: 22.1667,
		lon: 113.55,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 672000, 55.025, 81883],
			[2020, 685400, 25.28, 36884],
			[2021, 682500, 30.634, 44885],
			[2022, 677300, 24.929, 36807],
			[2023, 678800, 45.626, 67216],
			[2024, 687000, 49.467, 72005],
			[2025, 685900, 52.061, 75902]
		]
	},
	{
		code: "MDG",
		iso2: "mg",
		name: "Madagascar",
		capital: "Antananarivo",
		lat: -20.4667,
		lon: 45.7167,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 28219554, 14.105, 500],
			[2020, 28953556, 13.051, 451],
			[2021, 29691083, 14.355, 483],
			[2022, 30437261, 15.342, 504],
			[2023, 31195932, 16.037, 514],
			[2024, 31964956, 17.593, 550],
			[2025, 32740678, 19.62, 599]
		]
	},
	{
		code: "MWI",
		iso2: "mw",
		name: "Malawi",
		capital: "Lilongwe",
		lat: -13.9899,
		lon: 33.7703,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 19025752, 11.052, 581],
			[2020, 19533888, 11.769, 603],
			[2021, 20047258, 12.378, 617],
			[2022, 20568728, 12.429, 604],
			[2023, 21104482, 13.364, 633],
			[2024, 21655286, 11.312, 522],
			[2025, 22216120, 14.918, 672]
		]
	},
	{
		code: "MYS",
		iso2: "my",
		name: "Malaysia",
		capital: "Kuala Lumpur",
		lat: 3.12433,
		lon: 101.684,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 33440596, 365.178, 10920],
			[2020, 33889558, 337.456, 9958],
			[2021, 34282399, 373.785, 10903],
			[2022, 34695493, 407.831, 11755],
			[2023, 35126298, 399.949, 11386],
			[2024, 35557673, 422.227, 11874],
			[2025, 35977838, 472.193, 13125]
		]
	},
	{
		code: "MDV",
		iso2: "mv",
		name: "Maldives",
		capital: "Male",
		lat: 4.1742,
		lon: 73.5109,
		region: "South Asia",
		income: "Upper middle income",
		series: [
			[2019, 487731, 5.726, 11740],
			[2020, 502118, 3.713, 7394],
			[2021, 516154, 5.252, 10176],
			[2022, 524106, 6.177, 11786],
			[2023, 525994, 6.621, 12588],
			[2024, 527799, 7.062, 13379],
			[2025, 529676, 7.741, 14615]
		]
	},
	{
		code: "MLI",
		iso2: "ml",
		name: "Mali",
		capital: "Bamako",
		lat: 13.5667,
		lon: -7.50034,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 21068405, 20.477, 972],
			[2020, 21713836, 20.699, 953],
			[2021, 22388630, 22.999, 1027],
			[2022, 23072640, 22.54, 977],
			[2023, 23769127, 24.778, 1042],
			[2024, 24478595, 26.761, 1093],
			[2025, 25198821, 30.069, 1193]
		]
	},
	{
		code: "MLT",
		iso2: "mt",
		name: "Malta",
		capital: "Valletta",
		lat: 35.9042,
		lon: 14.5189,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 503912, 16.338, 32422],
			[2020, 515490, 16.405, 31823],
			[2021, 518150, 19.73, 38078],
			[2022, 531113, 18.939, 35659],
			[2023, 552747, 22.625, 40933],
			[2024, 568847, 25.043, 44024],
			[2025, 579704, 27.772, 47907]
		]
	},
	{
		code: "MHL",
		iso2: "mh",
		name: "Marshall Islands",
		capital: "Majuro",
		lat: 7.11046,
		lon: 171.135,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 44007, 0.233, 5292],
			[2020, 42706, 0.242, 5662],
			[2021, 41367, 0.261, 6315],
			[2022, 40077, 0.259, 6456],
			[2023, 38827, 0.264, 6799],
			[2024, 37548, 0.285, 7590],
			[2025, 36282, 0.308, 8489]
		]
	},
	{
		code: "MRT",
		iso2: "mr",
		name: "Mauritania",
		capital: "Nouakchott",
		lat: 18.2367,
		lon: -15.9824,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 4467708, 7.895, 1767],
			[2020, 4600131, 8.261, 1796],
			[2021, 4734874, 9.221, 1947],
			[2022, 4875637, 9.562, 1961],
			[2023, 5022441, 10.688, 2128],
			[2024, 5169395, 10.879, 2105],
			[2025, 5315065, 11.68, 2198]
		]
	},
	{
		code: "MUS",
		iso2: "mu",
		name: "Mauritius",
		capital: "Port Louis",
		lat: -20.1605,
		lon: 57.4977,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 1265985, 14.645, 11568],
			[2020, 1266014, 11.566, 9136],
			[2021, 1266334, 11.622, 9178],
			[2022, 1262523, 12.936, 10247],
			[2023, 1248647, 14.072, 11270],
			[2024, 1245779, 14.938, 11991],
			[2025, 1243741, 16.158, 12991]
		]
	},
	{
		code: "MEX",
		iso2: "mx",
		name: "Mexico",
		capital: "Mexico City",
		lat: 19.427,
		lon: -99.1276,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 125762982, 1304.106, 10370],
			[2020, 126799054, 1121.065, 8841],
			[2021, 127648148, 1316.569, 10314],
			[2022, 128613117, 1466.935, 11406],
			[2023, 129739759, 1794.41, 13831],
			[2024, 130861007, 1830.489, 13988],
			[2025, 131946900, 1832.641, 13889]
		]
	},
	{
		code: "FSM",
		iso2: "fm",
		name: "Micronesia, Fed. Sts.",
		capital: "Palikir",
		lat: 6.91771,
		lon: 158.185,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 110282, 0.395, 3582],
			[2020, 110916, 0.373, 3362],
			[2021, 111624, 0.392, 3508],
			[2022, 112114, 0.415, 3704],
			[2023, 112630, 0.443, 3933],
			[2024, 113160, 0.481, 4252],
			[2025, 113683, 0.502, 4414]
		]
	},
	{
		code: "MDA",
		iso2: "md",
		name: "Moldova",
		capital: "Chisinau",
		lat: 47.0167,
		lon: 28.8497,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 2664224, 11.737, 4405],
			[2020, 2635130, 11.531, 4376],
			[2021, 2595809, 13.692, 5275],
			[2022, 2528654, 14.525, 5744],
			[2023, 2457783, 16.712, 6800],
			[2024, 2402306, 18.207, 7579],
			[2025, 2360527, 20.352, 8622]
		]
	},
	{
		code: "MCO",
		iso2: "mc",
		name: "Monaco",
		capital: "Monaco",
		lat: 43.7325,
		lon: 7.41891,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 38109, 7.383, 193747],
			[2020, 38050, 6.731, 176892],
			[2021, 38527, 8.623, 223823],
			[2022, 38931, 8.8, 226052],
			[2023, 38956, 10.004, 256800],
			[2024, 38631, 11.126, 288002],
			[2025, 38341, null, null]
		]
	},
	{
		code: "MNG",
		iso2: "mn",
		name: "Mongolia",
		capital: "Ulaanbaatar",
		lat: 47.9129,
		lon: 106.937,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 3267673, 14.206, 4348],
			[2020, 3327204, 13.313, 4001],
			[2021, 3383741, 15.286, 4518],
			[2022, 3433748, 17.146, 4994],
			[2023, 3481145, 20.325, 5839],
			[2024, 3524788, 23.795, 6751],
			[2025, 3568978, 25.369, 7108]
		]
	},
	{
		code: "MNE",
		iso2: "me",
		name: "Montenegro",
		capital: "Podgorica",
		lat: 42.4602,
		lon: 19.2595,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 626753, 5.484, 8749],
			[2020, 626590, 4.734, 7555],
			[2021, 625053, 5.823, 9316],
			[2022, 623591, 6.26, 10038],
			[2023, 623529, 7.643, 12258],
			[2024, 623525, 8.274, 13270],
			[2025, 623129, 9.233, 14817]
		]
	},
	{
		code: "MAR",
		iso2: "ma",
		name: "Morocco",
		capital: "Rabat",
		lat: 33.9905,
		lon: -6.8704,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 36210898, 128.92, 3508],
			[2020, 36584208, 121.354, 3268],
			[2021, 36954442, 142.022, 3786],
			[2022, 37329064, 131.245, 3463],
			[2023, 37712505, 146.036, 3814],
			[2024, 38081173, 160.611, 4153],
			[2025, 38430770, 182.374, 4672]
		]
	},
	{
		code: "MOZ",
		iso2: "mz",
		name: "Mozambique",
		capital: "Maputo",
		lat: -25.9664,
		lon: 32.5713,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 29884380, 15.513, 519],
			[2020, 30783688, 14.235, 462],
			[2021, 31707800, 16.168, 510],
			[2022, 32656246, 18.884, 578],
			[2023, 33635160, 20.927, 622],
			[2024, 34631766, 22.752, 657],
			[2025, 35631653, 22.338, 627]
		]
	},
	{
		code: "MMR",
		iso2: "mm",
		name: "Myanmar",
		capital: "Naypyidaw",
		lat: 21.914,
		lon: 95.9562,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 52640713, 75.065, 1426],
			[2020, 53016522, 79.006, 1490],
			[2021, 53387102, 66.345, 1243],
			[2022, 53756787, 62.253, 1158],
			[2023, 54133798, 66.758, 1233],
			[2024, 54500091, 74.068, 1359],
			[2025, 54850648, 81.666, 1489]
		]
	},
	{
		code: "NAM",
		iso2: "na",
		name: "Namibia",
		capital: "Windhoek",
		lat: -22.5648,
		lon: 17.0931,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 2650494, 12.542, 4732],
			[2020, 2728762, 10.584, 3879],
			[2021, 2810548, 12.402, 4413],
			[2022, 2889662, 12.569, 4350],
			[2023, 2963095, 12.522, 4226],
			[2024, 3030131, 13.641, 4502],
			[2025, 3092816, 15.08, 4876]
		]
	},
	{
		code: "NRU",
		iso2: "nr",
		name: "Naoero",
		capital: "Yaren District",
		lat: -0.5477,
		lon: 166.920867,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 11587, 0.125, 10802],
			[2020, 11643, 0.125, 10709],
			[2021, 11709, 0.149, 12748],
			[2022, 11801, 0.181, 15310],
			[2023, 11875, 0.162, 13603],
			[2024, 11947, 0.168, 14048],
			[2025, 12025, 0.176, 14640]
		]
	},
	{
		code: "NPL",
		iso2: "np",
		name: "Nepal",
		capital: "Kathmandu",
		lat: 27.6939,
		lon: 85.3157,
		region: "South Asia",
		income: "Lower middle income",
		series: [
			[2019, 28414064, 34.186, 1203],
			[2020, 28966574, 33.434, 1154],
			[2021, 29475010, 36.925, 1253],
			[2022, 29715436, 41.183, 1386],
			[2023, 29694614, 41.049, 1382],
			[2024, 29651054, 43.299, 1460],
			[2025, 29618118, 45.49, 1536]
		]
	},
	{
		code: "NLD",
		iso2: "nl",
		name: "Netherlands",
		capital: "Amsterdam",
		lat: 52.3738,
		lon: 4.89095,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 17344874, 928.903, 53555],
			[2020, 17441500, 932.561, 53468],
			[2021, 17533044, 1054.472, 60142],
			[2022, 17700982, 1046.541, 59123],
			[2023, 17877117, 1135.476, 63516],
			[2024, 17993485, 1213.936, 67465],
			[2025, 18087633, 1332.768, 73684]
		]
	},
	{
		code: "NCL",
		iso2: "nc",
		name: "New Caledonia",
		capital: "Noum'ea",
		lat: -22.2677,
		lon: 166.464,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 283606, 9.476, 33411],
			[2020, 284176, 9.455, 33270],
			[2021, 285214, 10.071, 35312],
			[2022, 287123, 9.623, 33516],
			[2023, 289870, 9.769, 33702],
			[2024, 292639, 8.549, 29213],
			[2025, 295333, null, null]
		]
	},
	{
		code: "NZL",
		iso2: "nz",
		name: "New Zealand",
		capital: "Wellington",
		lat: -41.2865,
		lon: 174.776,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 4970300, 213.088, 42872],
			[2020, 5072400, 213.318, 42055],
			[2021, 5084600, 253.732, 49902],
			[2022, 5081700, 249.723, 49142],
			[2023, 5200000, 256.372, 49302],
			[2024, 5290000, 261.497, 49432],
			[2025, 5324700, 264.057, 49591]
		]
	},
	{
		code: "NIC",
		iso2: "ni",
		name: "Nicaragua",
		capital: "Managua",
		lat: 12.1475,
		lon: -86.2734,
		region: "Latin America & Caribbean",
		income: "Lower middle income",
		series: [
			[2019, 6483657, 12.699, 1959],
			[2020, 6565267, 12.726, 1938],
			[2021, 6644741, 14.209, 2138],
			[2022, 6730654, 15.635, 2323],
			[2023, 6823613, 17.806, 2609],
			[2024, 6916140, 19.696, 2848],
			[2025, 7007502, 22.237, 3173]
		]
	},
	{
		code: "NER",
		iso2: "ne",
		name: "Niger",
		capital: "Niamey",
		lat: 13.514,
		lon: 2.1073,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 22947757, 12.421, 541],
			[2020, 23717613, 13.648, 575],
			[2021, 24502140, 14.936, 610],
			[2022, 25311973, 15.532, 614],
			[2023, 26159867, 16.95, 648],
			[2024, 27032412, 19.73, 730],
			[2025, 27917831, 21.646, 775]
		]
	},
	{
		code: "NGA",
		iso2: "ng",
		name: "Nigeria",
		capital: "Abuja",
		lat: 9.05804,
		lon: 7.48906,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 209485641, 668.22, 3190],
			[2020, 213996181, 598.587, 2797],
			[2021, 218529286, 609.148, 2787],
			[2022, 223150896, 646.95, 2899],
			[2023, 227882945, 487.388, 2139],
			[2024, 232679478, 252.262, 1084],
			[2025, 237527782, 290.794, 1224]
		]
	},
	{
		code: "MKD",
		iso2: "mk",
		name: "North Macedonia",
		capital: "Skopje",
		lat: 42.0024,
		lon: 21.4361,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 1876262, 12.606, 6719],
			[2020, 1856124, 12.361, 6660],
			[2021, 1837114, 14.0, 7621],
			[2022, 1831712, 13.932, 7606],
			[2023, 1827816, 15.855, 8674],
			[2024, 1824359, 16.952, 9292],
			[2025, 1820909, 19.101, 10490]
		]
	},
	{
		code: "MNP",
		iso2: "mp",
		name: "Northern Mariana Islands",
		capital: "Saipan",
		lat: 15.1935,
		lon: 145.765,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 48129, 1.179, 24497],
			[2020, 47528, 0.866, 18221],
			[2021, 46979, 0.914, 19456],
			[2022, 46078, 1.096, 23786],
			[2023, 45143, null, null],
			[2024, 44278, null, null],
			[2025, 43541, null, null]
		]
	},
	{
		code: "NOR",
		iso2: "no",
		name: "Norway",
		capital: "Oslo",
		lat: 59.9138,
		lon: 10.7387,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 5347896, 424.245, 79329],
			[2020, 5379475, 382.253, 71058],
			[2021, 5408320, 521.592, 96443],
			[2022, 5457127, 617.322, 113122],
			[2023, 5519601, 502.198, 90984],
			[2024, 5572279, 500.886, 89889],
			[2025, 5610870, 530.756, 94594]
		]
	},
	{
		code: "OMN",
		iso2: "om",
		name: "Oman",
		capital: "Muscat",
		lat: 23.6105,
		lon: 58.5874,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 4591241, 88.061, 19180],
			[2020, 4522497, 75.909, 16785],
			[2021, 4500424, 87.324, 19403],
			[2022, 4730226, 109.853, 23224],
			[2023, 5049269, 106.175, 21028],
			[2024, 5281538, 107.137, 20285],
			[2025, 5494691, 109.605, 19947]
		]
	},
	{
		code: "PAK",
		iso2: "pk",
		name: "Pakistan",
		capital: "Islamabad",
		lat: 30.5167,
		lon: 72.8,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 230800899, 320.909, 1390],
			[2020, 235001746, 300.426, 1278],
			[2021, 239477801, 348.517, 1455],
			[2022, 243700667, 374.89, 1538],
			[2023, 247504495, 336.686, 1360],
			[2024, 251269164, 371.747, 1479],
			[2025, 255219554, 407.307, 1596]
		]
	},
	{
		code: "PLW",
		iso2: "pw",
		name: "Palau",
		capital: "Koror",
		lat: 7.34194,
		lon: 134.479,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 17798, 0.282, 15842],
			[2020, 17792, 0.259, 14556],
			[2021, 17783, 0.236, 13267],
			[2022, 17759, 0.247, 13935],
			[2023, 17727, 0.276, 15578],
			[2024, 17695, 0.322, 18169],
			[2025, 17663, 0.345, 19532]
		]
	},
	{
		code: "PAN",
		iso2: "pa",
		name: "Panama",
		capital: "Panama City",
		lat: 8.99427,
		lon: -79.5188,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 4234700, 69.779, 16478],
			[2020, 4293261, 57.06, 13291],
			[2021, 4345405, 67.396, 15510],
			[2022, 4400773, 76.479, 17379],
			[2023, 4458759, 83.812, 18797],
			[2024, 4515577, 86.524, 19161],
			[2025, 4571189, 90.463, 19790]
		]
	},
	{
		code: "PNG",
		iso2: "pg",
		name: "Papua New Guinea",
		capital: "Port Moresby",
		lat: -9.47357,
		lon: 147.194,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 9609010, 24.751, 2576],
			[2020, 9815746, 23.848, 2430],
			[2021, 10012896, 26.113, 2608],
			[2022, 10203169, 31.653, 3102],
			[2023, 10389635, 30.816, 2966],
			[2024, 10576502, 30.804, 2912],
			[2025, 10762817, 32.499, 3020]
		]
	},
	{
		code: "PRY",
		iso2: "py",
		name: "Paraguay",
		capital: "Asuncion",
		lat: -25.3005,
		lon: -57.6362,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 6515058, 37.925, 5821],
			[2020, 6603739, 35.432, 5365],
			[2021, 6684182, 39.937, 5975],
			[2022, 6760464, 41.841, 6189],
			[2023, 6844146, 43.14, 6303],
			[2024, 6929153, 44.739, 6457],
			[2025, 7013078, 49.278, 7027]
		]
	},
	{
		code: "PER",
		iso2: "pe",
		name: "Peru",
		capital: "Lima",
		lat: -12.0931,
		lon: -77.0465,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 32449303, 228.346, 7037],
			[2020, 32838579, 201.41, 6133],
			[2021, 33155882, 226.406, 6829],
			[2022, 33475438, 246.17, 7354],
			[2023, 33845617, 268.025, 7919],
			[2024, 34217848, 291.752, 8526],
			[2025, 34576665, 334.855, 9684]
		]
	},
	{
		code: "PHL",
		iso2: "ph",
		name: "Philippines",
		capital: "Manila",
		lat: 14.5515,
		lon: 121.035,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 110804683, 376.823, 3401],
			[2020, 112081264, 361.751, 3228],
			[2021, 113100950, 394.087, 3484],
			[2022, 113964338, 404.353, 3548],
			[2023, 114891199, 437.056, 3804],
			[2024, 115843670, 461.671, 3985],
			[2025, 116786962, 487.086, 4171]
		]
	},
	{
		code: "POL",
		iso2: "pl",
		name: "Poland",
		capital: "Warsaw",
		lat: 52.26,
		lon: 21.02,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 37965475, 602.684, 15875],
			[2020, 37515748, 605.914, 16151],
			[2021, 36981559, 689.17, 18636],
			[2022, 36821749, 695.607, 18891],
			[2023, 36687353, 812.451, 22145],
			[2024, 36559233, 917.767, 25104],
			[2025, 36435861, 1035.492, 28420]
		]
	},
	{
		code: "PRT",
		iso2: "pt",
		name: "Portugal",
		capital: "Lisbon",
		lat: 38.7072,
		lon: -9.13552,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 10286263, 240.116, 23343],
			[2020, 10297081, 229.619, 22299],
			[2021, 10361831, 256.056, 24711],
			[2022, 10434332, 256.899, 24621],
			[2023, 10578174, 292.324, 27635],
			[2024, 10694681, 313.657, 29328],
			[2025, 10804871, 346.64, 32082]
		]
	},
	{
		code: "PRI",
		iso2: "pr",
		name: "Puerto Rico (US)",
		capital: "San Juan",
		lat: 18.23,
		lon: -66.0,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 3302691, 105.126, 31831],
			[2020, 3281591, 103.131, 31427],
			[2021, 3262731, 106.427, 32619],
			[2022, 3220148, 113.844, 35354],
			[2023, 3203794, 118.479, 36981],
			[2024, 3202521, 126.03, 39353],
			[2025, 3184835, 129.368, 40620]
		]
	},
	{
		code: "QAT",
		iso2: "qa",
		name: "Qatar",
		capital: "Doha",
		lat: 25.2948,
		lon: 51.5082,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 2638657, 176.371, 66841],
			[2020, 2794148, 144.411, 51684],
			[2021, 2504910, 179.732, 71752],
			[2022, 2657333, 235.709, 88701],
			[2023, 2656032, 213.003, 80196],
			[2024, 2857822, 216.295, 75685],
			[2025, 2972215, 215.56, 72525]
		]
	},
	{
		code: "ROU",
		iso2: "ro",
		name: "Romania",
		capital: "Bucharest",
		lat: 44.4479,
		lon: 26.0979,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 19371648, 250.08, 12910],
			[2020, 19265250, 250.625, 13009],
			[2021, 19122059, 285.072, 14908],
			[2022, 19048502, 295.318, 15503],
			[2023, 19061062, 347.758, 18244],
			[2024, 19051804, 382.564, 20080],
			[2025, 19020271, 428.678, 22538]
		]
	},
	{
		code: "RUS",
		iso2: "ru",
		name: "Russian Federation",
		capital: "Moscow",
		lat: 55.7558,
		lon: 37.6176,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 145453291, 1693.115, 11448],
			[2020, 145245148, 1493.076, 10108],
			[2021, 144746762, 1829.187, 12425],
			[2022, 144236933, 2292.495, 15626],
			[2023, 143826130, 2046.285, 13987],
			[2024, 143669648, 2186.462, 14962],
			[2025, 143513328, 2561.31, 17547]
		]
	},
	{
		code: "RWA",
		iso2: "rw",
		name: "Rwanda",
		capital: "Kigali",
		lat: -1.95325,
		lon: 30.0587,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 12776103, 10.519, 823],
			[2020, 13065837, 10.487, 803],
			[2021, 13355260, 11.253, 843],
			[2022, 13651030, 13.747, 1007],
			[2023, 13954471, 14.807, 1061],
			[2024, 14256567, 15.111, 1060],
			[2025, 14569341, 16.372, 1124]
		]
	},
	{
		code: "WSM",
		iso2: "ws",
		name: "Samoa",
		capital: "Apia",
		lat: -13.8314,
		lon: -171.752,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 209780, 0.913, 4352],
			[2020, 211944, 0.869, 4100],
			[2021, 213779, 0.86, 4022],
			[2022, 215261, 0.89, 4132],
			[2023, 216663, 1.045, 4823],
			[2024, 218019, 1.176, 5393],
			[2025, 219306, 1.288, 5873]
		]
	},
	{
		code: "SMR",
		iso2: "sm",
		name: "San Marino",
		capital: "San Marino",
		lat: 43.9322,
		lon: 12.4486,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 34663, 1.616, 46627],
			[2020, 34770, 1.545, 44427],
			[2021, 34252, 1.855, 54169],
			[2022, 33755, 1.832, 54265],
			[2023, 33860, 2.027, 59871],
			[2024, 33977, null, null],
			[2025, 34109, null, null]
		]
	},
	{
		code: "STP",
		iso2: "st",
		name: "Sao Tome and Principe",
		capital: "Sao Tome",
		lat: 0.20618,
		lon: 6.6071,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 213392, 0.413, 1935],
			[2020, 217435, 0.471, 2167],
			[2021, 221961, 0.524, 2363],
			[2022, 226305, 0.541, 2390],
			[2023, 230871, 0.69, 2991],
			[2024, 235536, 0.825, 3503],
			[2025, 240254, 0.981, 4084]
		]
	},
	{
		code: "SAU",
		iso2: "sa",
		name: "Saudi Arabia",
		capital: "Riyadh",
		lat: 24.6748,
		lon: 46.6977,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 30063799, 888.89, 29567],
			[2020, 31552510, 767.951, 24339],
			[2021, 30784383, 982.661, 31921],
			[2022, 32175224, 1239.075, 38510],
			[2023, 33702731, 1218.585, 36157],
			[2024, 35300280, 1254.141, 35528],
			[2025, 36973555, 1276.943, 34537]
		]
	},
	{
		code: "SEN",
		iso2: "sn",
		name: "Senegal",
		capital: "Dakar",
		lat: 14.7247,
		lon: -17.4734,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 16352922, 23.404, 1431],
			[2020, 16789219, 24.531, 1461],
			[2021, 17220867, 27.521, 1598],
			[2022, 17651103, 27.783, 1574],
			[2023, 18077573, 30.696, 1698],
			[2024, 18501984, 32.17, 1739],
			[2025, 18931966, 37.007, 1955]
		]
	},
	{
		code: "SRB",
		iso2: "rs",
		name: "Serbia",
		capital: "Belgrade",
		lat: 44.8024,
		lon: 20.4656,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 6945235, 53.865, 7756],
			[2020, 6899126, 55.874, 8099],
			[2021, 6834326, 66.16, 9681],
			[2022, 6664449, 66.81, 10025],
			[2023, 6623183, 81.344, 12282],
			[2024, 6586476, 90.088, 13678],
			[2025, 6549143, 99.953, 15262]
		]
	},
	{
		code: "SYC",
		iso2: "sc",
		name: "Seychelles",
		capital: "Victoria",
		lat: -4.6309,
		lon: 55.4466,
		region: "Sub-Saharan Africa",
		income: "High income",
		series: [
			[2019, 97625, 1.869, 19142],
			[2020, 98462, 1.383, 14041],
			[2021, 99258, 1.487, 14983],
			[2022, 119878, 2.0, 16683],
			[2023, 119773, 2.172, 18131],
			[2024, 121354, 2.229, 18365],
			[2025, 122730, 2.387, 19449]
		]
	},
	{
		code: "SLE",
		iso2: "sl",
		name: "Sierra Leone",
		capital: "Freetown",
		lat: 8.4821,
		lon: -13.2134,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 7731991, 6.524, 844],
			[2020, 7912558, 6.688, 845],
			[2021, 8094602, 7.167, 885],
			[2022, 8276807, 7.121, 860],
			[2023, 8460512, 6.416, 758],
			[2024, 8642022, 6.971, 807],
			[2025, 8819794, 7.464, 846]
		]
	},
	{
		code: "SGP",
		iso2: "sg",
		name: "Singapore",
		capital: "Singapore",
		lat: 1.28941,
		lon: 103.85,
		region: "East Asia & Pacific",
		income: "High income",
		series: [
			[2019, 5703569, 376.827, 66069],
			[2020, 5685807, 351.227, 61773],
			[2021, 5453566, 441.111, 80885],
			[2022, 5637022, 514.253, 91228],
			[2023, 5917648, 511.182, 86383],
			[2024, 6036860, 572.877, 94897],
			[2025, 6111175, 603.87, 98814]
		]
	},
	{
		code: "SXM",
		iso2: "sx",
		name: "Sint Maarten (Dutch part)",
		capital: "Philipsburg",
		lat: null,
		lon: null,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 40385, 1.408, 34861],
			[2020, 41008, 1.236, 30151],
			[2021, 41571, 1.353, 32548],
			[2022, 42139, 1.593, 37793],
			[2023, 42749, 1.687, 39452],
			[2024, 43350, 1.798, 41473],
			[2025, 43923, 1.888, 42978]
		]
	},
	{
		code: "SVK",
		iso2: "sk",
		name: "Slovak Republic",
		capital: "Bratislava",
		lat: 48.1484,
		lon: 17.1073,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 5454147, 105.843, 19406],
			[2020, 5458827, 107.733, 19735],
			[2021, 5447247, 120.511, 22123],
			[2022, 5431752, 115.793, 21318],
			[2023, 5426740, 133.579, 24615],
			[2024, 5422069, 140.934, 25993],
			[2025, 5413813, 154.53, 28544]
		]
	},
	{
		code: "SVN",
		iso2: "si",
		name: "Slovenia",
		capital: "Ljubljana",
		lat: 46.0546,
		lon: 14.5044,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 2088385, 53.91, 25814],
			[2020, 2102419, 53.385, 25392],
			[2021, 2108079, 61.541, 29193],
			[2022, 2112076, 59.899, 28360],
			[2023, 2120461, 69.255, 32660],
			[2024, 2127400, 72.972, 34301],
			[2025, 2130986, 79.648, 37376]
		]
	},
	{
		code: "SLB",
		iso2: "sb",
		name: "Solomon Islands",
		capital: "Honiara",
		lat: -9.42676,
		lon: 159.949,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 728147, 1.619, 2224],
			[2020, 744498, 1.536, 2063],
			[2021, 762591, 1.558, 2043],
			[2022, 781066, 1.467, 1878],
			[2023, 800005, 1.506, 1883],
			[2024, 819198, 1.584, 1934],
			[2025, 838645, 1.75, 2086]
		]
	},
	{
		code: "SOM",
		iso2: "so",
		name: "Somalia, Fed. Rep.",
		capital: "Mogadishu",
		lat: 2.07515,
		lon: 45.3254,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 16030971, 8.656, 540],
			[2020, 16651191, 8.628, 518],
			[2021, 17271431, 9.483, 549],
			[2022, 17801897, 10.203, 573],
			[2023, 18358615, 10.958, 597],
			[2024, 19009151, 11.967, 630],
			[2025, 19654739, 12.995, 661]
		]
	},
	{
		code: "ZAF",
		iso2: "za",
		name: "South Africa",
		capital: "Pretoria",
		lat: -25.746,
		lon: 28.1871,
		region: "Sub-Saharan Africa",
		income: "Upper middle income",
		series: [
			[2019, 59587885, 389.33, 6534],
			[2020, 60562381, 337.975, 5581],
			[2021, 61502603, 419.986, 6829],
			[2022, 62378410, 407.596, 6534],
			[2023, 63212384, 381.441, 6034],
			[2024, 64007187, 401.145, 6267],
			[2025, 64747319, 427.184, 6598]
		]
	},
	{
		code: "SSD",
		iso2: "ss",
		name: "South Sudan",
		capital: "Juba",
		lat: 4.85,
		lon: 31.6,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 10423384, null, null],
			[2020, 10698467, null, null],
			[2021, 10865780, null, null],
			[2022, 11021177, null, null],
			[2023, 11483374, null, null],
			[2024, 11943408, null, null],
			[2025, 12188788, null, null]
		]
	},
	{
		code: "ESP",
		iso2: "es",
		name: "Spain",
		capital: "Madrid",
		lat: 40.4167,
		lon: -3.70327,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 47118501, 1403.496, 29787],
			[2020, 47359424, 1289.784, 27234],
			[2021, 47443821, 1461.245, 30799],
			[2022, 47786102, 1448.851, 30319],
			[2023, 48352528, 1619.482, 33493],
			[2024, 48848840, 1725.672, 35327],
			[2025, 49355143, 1906.453, 38627]
		]
	},
	{
		code: "LKA",
		iso2: "lk",
		name: "Sri Lanka",
		capital: "Colombo",
		lat: 6.92148,
		lon: 79.8528,
		region: "South Asia",
		income: "Upper middle income",
		series: [
			[2019, 21803000, 88.999, 4082],
			[2020, 21919000, 84.336, 3848],
			[2021, 22156000, 88.557, 3997],
			[2022, 22181000, 74.143, 3343],
			[2023, 22037000, 84.08, 3815],
			[2024, 21916000, 99.616, 4545],
			[2025, 21756000, 108.825, 5002]
		]
	},
	{
		code: "KNA",
		iso2: "kn",
		name: "St. Kitts and Nevis",
		capital: "Basseterre",
		lat: 17.3,
		lon: -62.7309,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 46952, 1.108, 23595],
			[2020, 46870, 0.884, 18859],
			[2021, 46763, 0.859, 18361],
			[2022, 46709, 0.981, 21012],
			[2023, 46758, 1.056, 22577],
			[2024, 46843, 1.122, 23961],
			[2025, 46922, 1.184, 25223]
		]
	},
	{
		code: "LCA",
		iso2: "lc",
		name: "St. Lucia",
		capital: "Castries",
		lat: 14.0,
		lon: -60.9832,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 177661, 2.09, 11764],
			[2020, 178250, 1.522, 8537],
			[2021, 178522, 1.871, 10481],
			[2022, 178781, 2.32, 12976],
			[2023, 179285, 2.441, 13617],
			[2024, 179744, 2.605, 14494],
			[2025, 180149, 2.656, 14746]
		]
	},
	{
		code: "MAF",
		iso2: "mf",
		name: "St. Martin (French part)",
		capital: "Marigot",
		lat: null,
		lon: null,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 34267, 0.652, 19033],
			[2020, 31786, null, null],
			[2021, 29961, 0.649, 21668],
			[2022, 28870, null, null],
			[2023, 27515, null, null],
			[2024, 26129, null, null],
			[2025, 24941, null, null]
		]
	},
	{
		code: "VCT",
		iso2: "vc",
		name: "St. Vincent and the Grenadines",
		capital: "Kingstown",
		lat: 13.2035,
		lon: -61.2653,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 104167, 0.91, 8741],
			[2020, 103526, 0.865, 8351],
			[2021, 102841, 0.889, 8641],
			[2022, 102046, 0.989, 9694],
			[2023, 101323, 1.072, 10582],
			[2024, 100616, 1.157, 11501],
			[2025, 99924, 1.255, 12562]
		]
	},
	{
		code: "SDN",
		iso2: "sd",
		name: "Sudan",
		capital: "Khartoum",
		lat: 15.5932,
		lon: 32.5363,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 45548175, 32.338, 710],
			[2020, 46789231, 27.035, 578],
			[2021, 48066924, 34.23, 712],
			[2022, 49383346, 51.667, 1046],
			[2023, 50042791, 39.898, 797],
			[2024, 50448963, 49.672, 985],
			[2025, 51662147, 60.163, 1165]
		]
	},
	{
		code: "SUR",
		iso2: "sr",
		name: "Suriname",
		capital: "Paramaribo",
		lat: 5.8232,
		lon: -55.1679,
		region: "Latin America & Caribbean",
		income: "Upper middle income",
		series: [
			[2019, 605768, 4.016, 6630],
			[2020, 612317, 2.912, 4755],
			[2021, 617896, 3.108, 5030],
			[2022, 623164, 3.792, 6084],
			[2023, 628886, 3.473, 5522],
			[2024, 634431, 4.417, 6962],
			[2025, 639850, 4.524, 7070]
		]
	},
	{
		code: "SWE",
		iso2: "se",
		name: "Sweden",
		capital: "Stockholm",
		lat: 59.3327,
		lon: 18.0645,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 10278887, 530.894, 51649],
			[2020, 10353442, 544.266, 52569],
			[2021, 10415811, 631.693, 60648],
			[2022, 10486941, 575.071, 54837],
			[2023, 10536632, 578.991, 54950],
			[2024, 10569709, 604.827, 57223],
			[2025, 10596620, 668.999, 63133]
		]
	},
	{
		code: "CHE",
		iso2: "ch",
		name: "Switzerland",
		capital: "Bern",
		lat: 46.948,
		lon: 7.44821,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 8575280, 736.385, 85873],
			[2020, 8638167, 756.096, 87530],
			[2021, 8704546, 840.71, 96583],
			[2022, 8777088, 858.479, 97809],
			[2023, 8888822, 928.435, 104450],
			[2024, 9005582, 969.92, 107702],
			[2025, 9092436, 1043.53, 114769]
		]
	},
	{
		code: "SYR",
		iso2: "sy",
		name: "Syrian Arab Republic",
		capital: "Damascus",
		lat: 33.5146,
		lon: 36.3119,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Low income",
		series: [
			[2019, 20353534, 22.583, 1110],
			[2020, 21049429, 12.502, 594],
			[2021, 21628839, 14.893, 689],
			[2022, 22462173, 23.738, 1057],
			[2023, 23594623, null, null],
			[2024, 24672760, null, null],
			[2025, 25620427, null, null]
		]
	},
	{
		code: "TJK",
		iso2: "tj",
		name: "Tajikistan",
		capital: "Dushanbe",
		lat: 38.5878,
		lon: 68.7864,
		region: "Europe & Central Asia",
		income: "Lower middle income",
		series: [
			[2019, 9529966, 8.301, 871],
			[2020, 9749310, 8.134, 834],
			[2021, 9966908, 8.938, 897],
			[2022, 10182222, 10.714, 1052],
			[2023, 10389799, 12.244, 1178],
			[2024, 10590927, 14.425, 1362],
			[2025, 10786734, 17.661, 1637]
		]
	},
	{
		code: "TZA",
		iso2: "tz",
		name: "Tanzania",
		capital: "Dodoma",
		lat: -6.17486,
		lon: 35.7382,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 59174891, 61.027, 1063],
			[2020, 60972798, 66.069, 1117],
			[2021, 62830412, 70.656, 1160],
			[2022, 64711821, 75.749, 1208],
			[2023, 66617606, 79.031, 1224],
			[2024, 68560157, 79.236, 1193],
			[2025, 70545865, 90.143, 1319]
		]
	},
	{
		code: "THA",
		iso2: "th",
		name: "Thailand",
		capital: "Bangkok",
		lat: 13.7308,
		lon: 100.521,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 71522271, 543.977, 7606],
			[2020, 71641484, 500.275, 6983],
			[2021, 71727332, 506.05, 7055],
			[2022, 71735329, 495.692, 6910],
			[2023, 71702435, 517.013, 7211],
			[2024, 71668011, 529.386, 7387],
			[2025, 71619863, 577.01, 8057]
		]
	},
	{
		code: "TLS",
		iso2: "tl",
		name: "Timor-Leste",
		capital: "Dili",
		lat: -8.56667,
		lon: 125.567,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 1300945, 2.033, 1562],
			[2020, 1326053, 2.163, 1631],
			[2021, 1350139, 3.625, 2685],
			[2022, 1369295, 3.209, 2343],
			[2023, 1384286, 2.08, 1502],
			[2024, 1400638, 1.866, 1332],
			[2025, 1418517, 1.902, 1341]
		]
	},
	{
		code: "TGO",
		iso2: "tg",
		name: "Togo",
		capital: "Lome",
		lat: 6.1228,
		lon: 1.2255,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 7619925, 6.993, 918],
			[2020, 7788054, 7.486, 961],
			[2021, 7936176, 8.542, 1076],
			[2022, 8068616, 8.646, 1072],
			[2023, 8223850, 9.723, 1182],
			[2024, 8406558, 10.643, 1266],
			[2025, 8591626, 11.89, 1384]
		]
	},
	{
		code: "TON",
		iso2: "to",
		name: "Tonga",
		capital: "Nuku'alofa",
		lat: -21.136,
		lon: -175.216,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 105669, 0.506, 4789],
			[2020, 105704, 0.507, 4792],
			[2021, 105490, 0.519, 4923],
			[2022, 105042, 0.557, 5298],
			[2023, 104597, 0.591, 5652],
			[2024, 104175, 0.647, 6215],
			[2025, 103742, 0.679, 6547]
		]
	},
	{
		code: "TTO",
		iso2: "tt",
		name: "Trinidad and Tobago",
		capital: "Port-of-Spain",
		lat: 10.6596,
		lon: -61.4789,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 1363985, 23.478, 17213],
			[2020, 1366725, 20.889, 15284],
			[2021, 1367558, 24.223, 17713],
			[2022, 1365805, 28.341, 20751],
			[2023, 1367510, 25.037, 18308],
			[2024, 1368333, 25.634, 18733],
			[2025, 1367764, 25.943, 18967]
		]
	},
	{
		code: "TUN",
		iso2: "tn",
		name: "Tunisia",
		capital: "Tunis",
		lat: 36.7899,
		lon: 10.21,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 11875081, 41.906, 3529],
			[2020, 11974057, 42.492, 3549],
			[2021, 12048622, 47.073, 3907],
			[2022, 12119334, 44.93, 3707],
			[2023, 12200431, 48.205, 3951],
			[2024, 12277109, 51.412, 4188],
			[2025, 12348573, 57.503, 4657]
		]
	},
	{
		code: "TUR",
		iso2: "tr",
		name: "Turkiye",
		capital: "Ankara",
		lat: 39.7153,
		lon: 32.3606,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 82579440, 775.853, 9395],
			[2020, 83384680, 733.628, 8798],
			[2021, 84147318, 839.939, 9982],
			[2022, 84979913, 926.097, 10898],
			[2023, 85325965, 1141.243, 13375],
			[2024, 85518661, 1359.124, 15893],
			[2025, 85878556, 1597.293, 18599]
		]
	},
	{
		code: "TKM",
		iso2: "tm",
		name: "Turkmenistan",
		capital: "Ashgabat",
		lat: 37.9509,
		lon: 58.3794,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 6803944, 29.7, 4365],
			[2020, 6949912, 27.351, 3935],
			[2021, 7092043, 26.334, 3713],
			[2022, 7230193, 37.584, 5198],
			[2023, 7364438, 39.02, 5298],
			[2024, 7494498, 44.249, 5904],
			[2025, 7618847, 49.829, 6540]
		]
	},
	{
		code: "TCA",
		iso2: "tc",
		name: "Turks and Caicos Islands",
		capital: "Grand Turk",
		lat: 21.4602778,
		lon: -71.141389,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 43166, 1.372, 31781],
			[2020, 44386, 0.918, 20691],
			[2021, 45243, 1.236, 27329],
			[2022, 45847, 1.434, 31281],
			[2023, 46198, 1.639, 35470],
			[2024, 46535, 1.745, 37507],
			[2025, 46855, null, null]
		]
	},
	{
		code: "TUV",
		iso2: "tv",
		name: "Tuvalu",
		capital: "Funafuti",
		lat: -8.6314877,
		lon: 179.089567,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 10581, 0.054, 5059],
			[2020, 10399, 0.052, 5030],
			[2021, 10194, 0.062, 6043],
			[2022, 9992, 0.054, 5415],
			[2023, 9816, 0.05, 5144],
			[2024, 9646, 0.057, 5884],
			[2025, 9492, 0.057, 6041]
		]
	},
	{
		code: "UGA",
		iso2: "ug",
		name: "Uganda",
		capital: "Kampala",
		lat: 0.314269,
		lon: 32.5729,
		region: "Sub-Saharan Africa",
		income: "Low income",
		series: [
			[2019, 42999637, 35.353, 822],
			[2020, 44457152, 37.6, 846],
			[2021, 45910930, 40.53, 883],
			[2022, 47312719, 45.565, 963],
			[2023, 48656601, 48.769, 1002],
			[2024, 50015092, 53.912, 1078],
			[2025, 51384894, 61.986, 1206]
		]
	},
	{
		code: "UKR",
		iso2: "ua",
		name: "Ukraine",
		capital: "Kiev",
		lat: 50.4536,
		lon: 30.5038,
		region: "Europe & Central Asia",
		income: "Upper middle income",
		series: [
			[2019, 44957458, 153.883, 3620],
			[2020, 44680014, 156.618, 3710],
			[2021, 44298640, 199.766, 4776],
			[2022, 41048766, 161.99, 4200],
			[2023, 37732836, 181.222, 5140],
			[2024, 37860221, 190.834, 5392],
			[2025, 38980376, 214.233, 5866]
		]
	},
	{
		code: "ARE",
		iso2: "ae",
		name: "United Arab Emirates",
		capital: "Abu Dhabi",
		lat: 24.4764,
		lon: 54.3705,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "High income",
		series: [
			[2019, 9445785, 433.926, 45939],
			[2020, 9401038, 357.162, 37992],
			[2021, 9575152, 422.441, 44118],
			[2022, 10074977, 511.403, 50760],
			[2023, 10483751, 522.622, 49851],
			[2024, 10986400, 552.325, 50274],
			[2025, 11513149, null, null]
		]
	},
	{
		code: "GBR",
		iso2: "gb",
		name: "United Kingdom",
		capital: "London",
		lat: 51.5002,
		lon: -0.126236,
		region: "Europe & Central Asia",
		income: "High income",
		series: [
			[2019, 66628000, 2875.71, 43161],
			[2020, 66740000, 2724.001, 40815],
			[2021, 66978000, 3194.559, 47696],
			[2022, 67636000, 3181.244, 47035],
			[2023, 68526000, 3420.797, 49920],
			[2024, 69281000, 3695.54, 53341],
			[2025, 69487000, 4002.588, 57602]
		]
	},
	{
		code: "USA",
		iso2: "us",
		name: "United States",
		capital: "Washington D.C.",
		lat: 38.8895,
		lon: -77.032,
		region: "North America",
		income: "High income",
		series: [
			[2019, 330226227, 21539.982, 65228],
			[2020, 331578104, 21375.281, 64465],
			[2021, 332100166, 23725.645, 71441],
			[2022, 333996304, 26054.614, 78009],
			[2023, 336755052, 27811.517, 82587],
			[2024, 340003797, 29298.013, 86170],
			[2025, 341784857, 30769.7, 90027]
		]
	},
	{
		code: "URY",
		iso2: "uy",
		name: "Uruguay",
		capital: "Montevideo",
		lat: -34.8941,
		lon: -56.0675,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 3397206, 62.222, 18316],
			[2020, 3398968, 53.559, 15758],
			[2021, 3396695, 60.739, 17882],
			[2022, 3390913, 71.241, 21009],
			[2023, 3388081, 79.209, 23379],
			[2024, 3386588, 82.323, 24308],
			[2025, 3384688, 85.348, 25216]
		]
	},
	{
		code: "UZB",
		iso2: "uz",
		name: "Uzbekistan",
		capital: "Tashkent",
		lat: 41.3052,
		lon: 69.269,
		region: "Europe & Central Asia",
		income: "Lower middle income",
		series: [
			[2019, 32964701, 70.171, 2129],
			[2020, 33586372, 70.127, 2088],
			[2021, 34243696, 81.17, 2370],
			[2022, 34938955, 94.286, 2699],
			[2023, 35652307, 107.527, 3016],
			[2024, 36361859, 121.356, 3337],
			[2025, 37053428, 147.038, 3968]
		]
	},
	{
		code: "VUT",
		iso2: "vu",
		name: "Vanuatu",
		capital: "Port-Vila",
		lat: -17.7404,
		lon: 168.321,
		region: "East Asia & Pacific",
		income: "Lower middle income",
		series: [
			[2019, 291985, 1.062, 3636],
			[2020, 298858, 1.017, 3404],
			[2021, 305868, 1.094, 3576],
			[2022, 313046, 1.152, 3680],
			[2023, 320409, 1.188, 3708],
			[2024, 327777, 1.298, 3960],
			[2025, 335169, 1.354, 4039]
		]
	},
	{
		code: "VEN",
		iso2: "ve",
		name: "Venezuela, RB",
		capital: "Caracas",
		lat: 9.08165,
		lon: -69.8371,
		region: "Latin America & Caribbean",
		income: "Lower middle income",
		series: [
			[2019, 28938098, 73.014, 2523],
			[2020, 28444077, 42.838, 1506],
			[2021, 28237826, 56.615, 2005],
			[2022, 28213017, 89.013, 3155],
			[2023, 28300854, 102.378, 3617],
			[2024, 28405543, 120.566, 4244],
			[2025, 28516896, 99.661, 3495]
		]
	},
	{
		code: "VNM",
		iso2: "vn",
		name: "Viet Nam",
		capital: "Hanoi",
		lat: 21.0069,
		lon: 105.825,
		region: "East Asia & Pacific",
		income: "Upper middle income",
		series: [
			[2019, 97173776, 334.365, 3441],
			[2020, 98079191, 346.616, 3534],
			[2021, 98935098, 366.475, 3704],
			[2022, 99680655, 413.445, 4148],
			[2023, 100352192, 433.805, 4323],
			[2024, 100987686, 476.325, 4717],
			[2025, 101598527, 514.697, 5066]
		]
	},
	{
		code: "VIR",
		iso2: "vi",
		name: "Virgin Islands (U.S.)",
		capital: "Charlotte Amalie",
		lat: 18.3358,
		lon: -64.8963,
		region: "Latin America & Caribbean",
		income: "High income",
		series: [
			[2019, 106669, 4.121, 38634],
			[2020, 106290, 4.229, 39787],
			[2021, 105870, 4.507, 42571],
			[2022, 105413, 4.672, 44321],
			[2023, 104917, null, null],
			[2024, 104377, null, null],
			[2025, 103792, null, null]
		]
	},
	{
		code: "PSE",
		iso2: "ps",
		name: "West Bank and Gaza",
		capital: "",
		lat: null,
		lon: null,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Lower middle income",
		series: [
			[2019, 4685306, 17.134, 3657],
			[2020, 4803269, 15.532, 3234],
			[2021, 4922749, 18.109, 3679],
			[2022, 5043612, 19.166, 3800],
			[2023, 5165775, 18.635, 3607],
			[2024, 5289152, 16.017, 3028],
			[2025, 5413596, 17.167, 3171]
		]
	},
	{
		code: "YEM",
		iso2: "ye",
		name: "Yemen, Rep.",
		capital: "Sana'a",
		lat: 15.352,
		lon: 44.2075,
		region: "Middle East, North Africa, Afghanistan & Pakistan",
		income: "Low income",
		series: [
			[2019, 35111408, null, null],
			[2020, 36134863, null, null],
			[2021, 37140230, null, null],
			[2022, 38222876, null, null],
			[2023, 39390799, null, null],
			[2024, 40583164, null, null],
			[2025, 41773878, null, null]
		]
	},
	{
		code: "ZMB",
		iso2: "zm",
		name: "Zambia",
		capital: "Lusaka",
		lat: -15.3982,
		lon: 28.2937,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 18513839, 23.309, 1259],
			[2020, 19059395, 18.138, 952],
			[2021, 19603607, 22.096, 1127],
			[2022, 20152938, 29.164, 1447],
			[2023, 20723965, 27.578, 1331],
			[2024, 21314956, 25.303, 1187],
			[2025, 21913874, 28.88, 1318]
		]
	},
	{
		code: "ZWE",
		iso2: "zw",
		name: "Zimbabwe",
		capital: "Harare",
		lat: -17.8312,
		lon: 31.0672,
		region: "Sub-Saharan Africa",
		income: "Lower middle income",
		series: [
			[2019, 15271368, 33.361, 2185],
			[2020, 15526888, 31.98, 2060],
			[2021, 15797210, 41.288, 2614],
			[2022, 16069056, 40.758, 2536],
			[2023, 16340822, 35.872, 2195],
			[2024, 16634373, 41.522, 2496],
			[2025, 16950795, 51.216, 3021]
		]
	}
];

export const RW_COUNTRY_BY_CODE: Record<string, RwCountry> = Object.fromEntries(RW_COUNTRIES.map((c) => [c.code, c]));

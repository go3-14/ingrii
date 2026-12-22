/**
 * Everyday foods that need no explanation: "sugar", "onion powder", "mango pulp". The app only says that it knows
 * the word. It makes no statement about the food, so there is no source here.
 *
 * Every word of a name must be known, so "karawan extract" is still reported as something we do not know.
 */
const words = (s: string) => new Set(s.trim().split(/\s+/));

const FOODS = words(`
  sugar salt water milk cream butter cheese paneer curd yoghurt yogurt ghee egg eggs honey jaggery khandsari yeast vinegar
  tea coffee cocoa chocolate malt vanilla cola
  wheat barley oat oats rye maize corn rice millet millets ragi jowar bajra sorghum quinoa amaranth semolina suji rava sooji
  flour bran germ grain grains cereal cereals pulse pulses starch grits meal flakes poha
  gram besan dal dhal moong mung moth urad toor tur masoor chana chickpea chickpeas lentil lentils pea peas bean beans
  rajma soya soy soybean soyabean tepary
  potato potatoes onion onions garlic ginger tomato tomatoes carrot carrots cabbage capsicum spinach beetroot pumpkin
  cauliflower mushroom mushrooms cucumber vegetable vegetables celery radish
  apple mango orange banana pineapple papaya guava grape grapes pear peach apricot lemon lime strawberry raspberry blueberry
  cranberry pomegranate litchi lychee kiwi plum cherry fig figs date dates raisin raisins passion fruit fruits berry berries
  amla tamarind kokum melon watermelon
  almond almonds cashew cashews cashewnut cashewnuts peanut peanuts groundnut groundnuts walnut walnuts pistachio pistachios
  hazelnut hazelnuts nut nuts coconut sesame til flaxseed flaxseeds linseed chia mustard sunflower safflower cotton
  cottonseed olive canola rapeseed ricebran seed seeds
  spice spices condiment condiments masala chilli chillies chili chilly cumin jeera coriander turmeric haldi pepper
  cardamom elaichi clove cloves cinnamon nutmeg mace fenugreek methi kasuri fennel saunf aniseed anise star ajwain carom
  caraway bay curry mint asafoetida hing saffron kesar oregano basil thyme rosemary parsley paprika herb herbs poppy
  tapioca sago caramel vitamin vitamins mineral minerals
  chicken mutton fish prawn meat oil oils fat juice
`);

/** Words that say how a food was prepared or which kind it is. On their own they name no food. */
const HOW = words(`
  powder powders paste puree pulp pulps concentrate concentrated juice juices pieces piece bits chunks slices leaf leaves
  dried dry dehydrated roasted toasted fried baked rolled ground crushed cracked puffed flaked whole split raw ripe fresh
  desiccated deoiled refined filtered cold pressed virgin edible common iodised black white red green yellow brown pink rock
  sea big small baby bengal french sweet sour hot degermed toned double full skimmed pasteurised pasteurized homogenised
  standardised carbonated purified drinking treated mineral mixed mix blend assorted other extract
  premix less than a b c d e k
  contains with of from and the added sweetened unsweetened
`);

const wordsOf = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\d+(?:\.\d+)?\s*%?/g, ' ')
    .split(/[^\p{L}]+/u)
    .filter(Boolean);

/** Whether a name is made only of everyday food words. "Powder" alone is not a food. */
export function isEverydayFood(name: string): boolean {
  const all = wordsOf(name);
  return all.length > 0 && all.every((w) => FOODS.has(w) || HOW.has(w)) && all.some((w) => FOODS.has(w));
}

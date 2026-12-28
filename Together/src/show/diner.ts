import type { Dealer } from "./deal.ts"

type Code = [phrase: string, food: string]
type Menu = [Code, Code, Code, Code]

// Each service uses one of the first two codes and one of the last two.
// Every combination appears on the board, so both clues matter.
export const menus: Menu[] = [
  [["sunrise", "Eggs"], ["a haystack", "Hash browns"], ["a blanket", "cheese"], ["a campfire", "hot sauce"]],
  [["a raft", "Toast"], ["a life ring", "Bagel"], ["fresh snow", "sugar"], ["a bee sting", "honey"]],
  [["a tower", "Pancakes"], ["a quilt", "Waffles"], ["a mudslide", "chocolate"], ["a blizzard", "whipped cream"]],
  [["a full moon", "Pizza"], ["a crescent", "Calzone"], ["little wheels", "pepperoni"], ["umbrellas", "mushrooms"]],
  [["a bird’s nest", "Noodles"], ["a snowbank", "Rice"], ["a forest", "broccoli"], ["gold coins", "carrots"]],
  [["a pillow", "Ravioli"], ["a bow tie", "Farfalle"], ["a red carpet", "tomato sauce"], ["a lawn", "pesto"]],
  [["a crown", "Pie"], ["a brick", "Brownie"], ["an iceberg", "ice cream"], ["a ribbon", "caramel"]],
  [["a canoe", "Hot dog"], ["a spaceship", "Burger"], ["a yellow line", "mustard"], ["lily pads", "pickles"]],
  [["a snowman", "Sundae"], ["a tornado", "Milkshake"], ["confetti", "sprinkles"], ["a red nose", "a cherry"]],
  [["a garden", "Salad"], ["a log cabin", "Fries"], ["tiny clouds", "feta"], ["pebbles", "croutons"]],
  [["a sleeping bag", "Burrito"], ["a hammock", "Taco"], ["a green light", "guacamole"], ["a red light", "salsa"]],
  [["a volcano", "Soup"], ["a landslide", "Chilli"], ["a white flag", "sour cream"], ["a bonfire", "jalapeños"]],
  [["a treasure chest", "Baked potato"], ["a sandcastle", "Mash"], ["gold bars", "butter"], ["new grass", "chives"]],
  [["a sleeping bear", "Porridge"], ["a rock garden", "Granola"], ["a purple bruise", "berries"], ["a big grin", "banana"]],
  [["a comet", "Croissant"], ["a spinning top", "Muffin"], ["a red scarf", "jam"], ["a dust storm", "cinnamon"]],
  [["a spiral", "Cinnamon roll"], ["a tyre", "Doughnut"], ["a silver lining", "glaze"], ["a beach", "coconut"]],
  [["a shark fin", "Toastie"], ["a double decker", "Club sandwich"], ["a ruffle", "lettuce"], ["a ladder", "bacon"]],
  [["a crescent moon", "Dumplings"], ["a little parcel", "Spring rolls"], ["black rain", "soy sauce"], ["rubies", "chilli flakes"]],
]

const guests = [
  "Dot, retired tooth fairy", "Lou, night bus poet", "Kit, competitive napper", "Sal, serial spoon thief",
  "Bo, off-duty cupid", "Pip, escape artist", "Jo, amateur ghost", "Fig, professional third wheel",
  "Ray, moon tour guide", "Dee, local legend", "Pat, secret millionaire", "Bea, bee translator",
]
const requests = [
  "Could I get % and a side of #?", "Last time I had % with #. I still dream about it.",
  "I’ve had a long night. Make it % with extra #.", "Doctor’s orders. I need % with #.",
  "My usual, please. That’s % with #.", "I promised my date % and #. Please save me.",
]

export const badges = ["Heart", "Star", "Moon"]
export const service = ["Plate", "Box", "Bag"]

export interface Ticket {
  counter: { guest: string; quote: string; badge: string }
  kitchen: { codes: Code[]; dishes: string[]; rules: string[] }
  dish: number
  serve: number
}

export function takeOrder(menu: Menu, deal: Dealer): Ticket {
  const [main, base] = menu[deal.random(2)]
  const [extra, topping] = menu[2 + deal.random(2)]
  const dishes = deal.shuffle(menu.slice(0, 2).flatMap(([, a]) => menu.slice(2).map(([, b]) => a + " + " + b)))
  const rules = deal.shuffle(service)
  const badge = deal.random(3)
  return {
    counter: {
      guest: guests[deal.random(guests.length)],
      quote: requests[deal.random(requests.length)].replace("%", main).replace("#", extra),
      badge: badges[badge],
    },
    kitchen: { codes: deal.shuffle(menu), dishes, rules },
    dish: dishes.indexOf(base + " + " + topping),
    serve: service.indexOf(rules[badge]),
  }
}

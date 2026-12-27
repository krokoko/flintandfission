# Historical reference for Flint & Fission

Open the epoch guide from the age button. Dates describe the period a chapter evokes. They do not date a whole people, imply that every region followed this order or indicate when a technique was first invented. The early chapters combine evidence from several regions. Later dates lean toward European and Atlantic history. Each player follows the same rules.

## From camp to city

The opening compresses tens of thousands of years. The Smithsonian documents [bone and ivory sewing needles](https://humanorigins.si.edu/evidence/behavior/making-clothing/bone-and-ivory-needles) and the much later [shift toward agriculture](https://humanorigins.si.edu/education/fun-facts/how-strong-are-we). The game starts with stitched hides, timber, stone and a shared fire. The garden plot, permanent housing and palisade represent the village end of the chapter. Players can feed and defend a settlement without waiting for masonry or metal.

In [the opening economy](skirmish.md#feeding-a-prehistoric-camp), the fire already burns. The optional study represents organizing food preservation at a drop-off. Hunters follow a finite herd between seasonal grazing grounds. The flint purchase represents equipping a camp with better tools. Winter wolf encounters and the radius of town protection are gameplay choices that reward cooperation and make the location of a permanent village matter. Seed saving and goat herding represent the shift toward tending crops and animals. The seasonal calendar compresses that change into a recurring choice between gathering, moving camp supplies and reserving grain for the next planting. Each visible deer represents one quarter of the starting food, so an animal disappearing marks a supply threshold. The initial hide shelters become roundhouses when the player pays for the Town Center. Packing up caches allows short moves between food sources while the founding camp remains the victory target.

The Copper and Bronze transitions draw on the Met’s [history of Uruk](https://www.metmuseum.org/essays/uruk-the-first-city) and its [Mesopotamian chronology](https://resources.metmuseum.org/resources/metpublications/pdf/Royal_City_of_Susa_Ancient_Near_Eastern_Treasures_in_the_Louvre.pdf#page=20). Markets, mining and permanent guard towers arrive in Copper. Bronze introduces organized infantry and scribal schooling. Iron adds the Ironworks. Torsion engines follow in Classical, consistent with the evidence for [Greek and Roman artillery](https://www.sciencedirect.com/science/article/pii/S0094114X09001402).

### Mirrored opening review

The test `mirrored_openings_measure_first_delivery_and_net_food` compares
two foragers per side on Twin Fords, seeds 1 through 24. Both sides issue
the same orders without combat. Three additional Citizens are available
for parallel construction. The preservation opening uses berries, builds
a cache and a Teaching Hearth, funds Firekeeping as soon as possible and
checks that a delivery earns a bonus. The second timing includes food
spent on construction and research. Timber is accounted for separately.

| Opening | Mean first delivery | Mean time to gain 100 food net |
| --- | ---: | ---: |
| Berries | 6.41 s | 31.52 s |
| Two hunters | 10.03 s | 31.01 s |
| Two hunters with a Hunting Camp under construction | 10.03 s | 30.72 s |
| Berries and early preservation | 6.41 s | 34.20 s |

Global Citizen IDs originally gave opposing crews different approach
points. Assigning mirrored positions by starting crew slot brought the
two banks into agreement on both milestones for every run. Berries pay
first and hunting catches up around the second milestone. Keep the
current yields. These short openings do not measure long-term returns
from preservation, winter risk or attacks on delivery routes.

## Institutions and industry

Early learning happens at a Teaching Hearth. The same site becomes a Craft Circle, Scroll House, Scholars’ Hall and finally a Research Center in Steam. Its location and paid studies persist. A separate School can become a University in Feudal. [Oxford records teaching by 1096](https://www.ox.ac.uk/about/the-university/history). The medieval date represents one institutional model. Scholarship has a much longer history.

Renaissance covers the spread of [printmaking](https://www.metmuseum.org/ru/toah/ht/08/euwc) and gunpowder armies. Sail emphasizes fleet logistics and flintlocks, exemplified by a [Royal Armouries piece from around 1727](https://royalarmouries.org/collection/object/object-15502). Steam marks industrial adoption. [Newcomen’s early engine](https://blog.sciencemuseum.org.uk/a-new-age/) predates that chapter. Industrial moves to mass production, grids and automatic fire.

## Modern and speculative chapters

Motor covers mechanized armies and fixed-wing aviation. Atomic starts with the [1945 nuclear threshold](https://www.energy.gov/nrr/nrr-manhattan-project) and introduces helicopter transport and medical evacuation, drawing on [Korean War deployments](https://achh.army.mil/history/book-medicalevacuation-neelhelievacinkorea/). Information includes digital networks such as the [Web at CERN](https://home.cern/science/computing/the-birth-of-the-web). Its robots, railgun and directed-energy defenses are extrapolations. Orbital is explicitly fictional and includes shields, programmable matter and the Rift Gate.

## Gameplay interpretation

The starred technique funds the listed unit’s existing level-two improvement. The first thirteen techniques supply one attack point each to that type and count toward advancement. Some are older practices that become widespread or useful in this chapter. A nation that has already completed the Level 2 study keeps the credit. [Alloying and Charcoal burning](research-progression.md) are separate technology requirements for entering Bronze and Iron respectively. The final chapter has no advance cost and instead highlights an optional technology.

Heroes, prophets, accelerated research, shared mineral stocks and instant changes to existing structures remain game conventions. Each period needs a readable economy, a way to survive raids and a reachable next chapter. Use the paired Streets and Companies views in `mise run art:front` to compare the first hides and camps with later equipment. Use Workwear in `mise run art:work` to inspect workers in every chapter.

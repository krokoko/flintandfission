# The Flint & Fission score

Phones without Vorbis support load MP3 copies of the same two recording banks. Keep their cue offsets intact. To refresh either copy, transcode the corresponding Ogg file with FFmpeg using `-map_metadata -1 -c:a libmp3lame -b:a 96k`. The hosted game downloads only the preferred format unless decoding fails.

[The score](../ui/music.js) is written in six eighth notes per bar. The opening phrase climbs from D to A to C, then falls through B natural to F. The harp moves between a low open fifth and a higher answer. Listen for the same notes in the horns during a raid.

| Cue | Trigger | Arrangement |
| --- | --- | --- |
| Where the Banks Meet | Landing page on load, or the first interaction if autoplay is blocked | Harp and flute introduce the theme over bowed strings. |
| Uncharted Water | Exploring or waiting during the day | Short phrases leave space for work sounds. |
| Lamps on the Water | Quiet nights | A slow harp figure under alternating flute and string phrases. |
| Raising the Town | A citizen builds, repairs or refits | A regular pulse continues for five seconds after the last work update. |
| Hold the Ford | A visible volley | Short bow strokes and low drums take over for at least nine seconds. |
| A New Morning | Victory | Horns lead to a major chord. |
| Embers | Defeat or surrender | A slower descending cello line. |
| Still Water | Draw | A short open ending. |

The first two epochs leave gaps in the bass. Bronze fills them. Iron introduces sustained strings, Classical adds short bowed notes during construction, and Feudal gives the strings a turn at the melody. Later ages add high answers, metal percussion, snare and doubled harp notes. These are arrangements of one score. The clock runs in real seconds even at 4× speed. Returning from a raid continues at a phrase boundary. Each ending plays once.

## Asset provenance

The original note sequences and arrangements use 31 individual recordings from [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e), released under [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE). The bank contains trimmed, filtered and gain-adjusted mono recordings at 24 kHz. Each row in [the index](../assets/instruments.json) gives the MIDI reference pitch, start and duration in seconds in [the Ogg Vorbis bank](../assets/river.ogg). Keep the index and recordings together. The regular build embeds both without a network request or audio conversion tools.

### Recorded samples

- `Strings/Harp/KSHarp_A2_mf.wav`
- `Strings/Harp/KSHarp_E3_mf.wav`
- `Strings/Harp/KSHarp_B3_mf.wav`
- `Strings/Harp/KSHarp_F4_mf.wav`
- `Strings/Harp/KSHarp_C5_mf.wav`
- `Strings/Cello Section/susvib/susvib_G1_v1_1.wav`
- `Strings/Cello Section/susvib/susvib_D2_v1_1.wav`
- `Strings/Cello Section/susvib/susvib_A2_v1_1.wav`
- `Strings/Cello Section/susvib/susvib_C3_v1_1.wav`
- `Strings/Cello Section/spic/spic_G1_v1_RR1.wav`
- `Strings/Cello Section/spic/spic_D2_v1_RR1.wav`
- `Strings/Cello Section/spic/spic_A2_v1_RR1.wav`
- `Strings/Violin Section/susVib/VlnEns_susVib_A2_v1.wav`
- `Strings/Violin Section/susVib/VlnEns_susVib_D3_v1.wav`
- `Strings/Violin Section/susVib/VlnEns_susVib_A3_v1.wav`
- `Strings/Violin Section/susVib/VlnEns_susVib_E4_v1.wav`
- `Woodwinds/Flute/susvib/LDFlute_susvib_C3_v1_1.wav`
- `Woodwinds/Flute/susvib/LDFlute_susvib_E3_v1_1.wav`
- `Woodwinds/Flute/susvib/LDFlute_susvib_A3_v1_1.wav`
- `Woodwinds/Flute/susvib/LDFlute_susvib_C4_v1_1.wav`
- `Woodwinds/Flute/susvib/LDFlute_susvib_E4_v1_1.wav`
- `Brass/F Horn/sus/MOHorn_sus_D2_v1_1.wav`
- `Brass/F Horn/sus/MOHorn_sus_A2_v1_1.wav`
- `Brass/F Horn/sus/MOHorn_sus_C3_v1_1.wav`
- `Brass/F Horn/sus/MOHorn_sus_D4_v1_1.wav`
- `Percussion/BDrumNewhit_v3_rr1_Sum.wav`
- `Percussion/Conga-HitN_v2_rr1_Sum.wav`
- `Percussion/Claves1_Hit_v1_rr1_Sum.wav`
- `Percussion/Snare2-HitSN_v1_rr1_Sum.wav`
- `Percussion/Tamb1-Hit_v1_rr1_Sum.wav`
- `Percussion/Anvil_Hit1_v1_Sum.wav`

## What the player hears

The Effects slider controls the short signals. A harp rises when research finishes. Two drum beats mark the last recruit leaving a queue. A horn climbs three notes at an epoch change. When several events share a frame, the settlement alarm takes precedence, followed by the epoch, research and training. Cancelling a project or waiting at a blocked exit stays silent.

Only moving contacts seen in two consecutive views can make travel sounds. Each group shares the sound of its closest horse, tracked vehicle, boat or aircraft. Slowed wood strikes and grass suggest hoofbeats, stone and metal make the tracks, and short fades cut wakes and flyovers from the river and wind recordings. These are layered effects, not recordings of engines.

A visible killing blow triggers a crack and falling masonry timed to the last projectile. Listen near your silo for the hatch and exhaust. The Zenith charge comes from the designated target. The nuclear warning never gives away the rival silo. Impact sounds follow the simulation clock, so pausing or changing speed preserves the warning interval.

## Outdoor sounds

[The soundscape](../ui/soundscape.js) uses a separate [recording bank](../assets/soundscape.ogg) with [offsets and durations](../assets/soundscape.json) in seconds. Each clip is mono at 24 kHz. The five ambient recordings have crossfaded seams and different loop lengths. The axe has three separate strikes from the same recording.

Birds follow visible groves. Crickets use the solar clock, and moving the camera near the visible river on Twin Fords brings up the sound of water. Wind and rain follow local weather. Battle lowers the outdoor sounds. The Effects slider covers brief sounds, including nearby work and volleys. At most ten short positional sounds can overlap. Bow and artillery impacts have their own positions and timing. Several weapons share a sound family.

The mixer checks for local work every 0.26 seconds of audio time. Each trade contributes its nearest active worker. Up to two trades play per check, with priority for the ones heard least recently. A new load can trigger a pickup sound when a fast game skips the stationary pose. A completed building gets a final pair of strikes. Both use the player’s observed snapshots.

The same recordings supply several variations. Iron gets a low double strike, gold a brighter ring over stone, and the quarry a stone impact followed by a pick. Snow slows and filters the rain recording. Fog softens the wind and wildlife. Floodwater uses the river recording. Ice cracks and meteorite impacts play on the transition to the active phase. The mix keeps music, effects and ambience on their existing volume controls.

All field sources below use [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The first six are excerpts from Freesound. The remaining clips come from the lavender.pet collection and Maximilian Feix’s plinkfx via the [free sound effects library](https://github.com/Robj1925/free-sfx-library/blob/813cc8a0956de622a273504a2d173e1462894e3b/LICENSE-NOTES.md). These include designed sounds such as bow and laser effects.

| Sound | Recording or effect |
| --- | --- |
| rain | [SamsterBirdies](https://freesound.org/people/SamsterBirdies/sounds/584272/) |
| birds | [SamsterBirdies](https://freesound.org/people/SamsterBirdies/sounds/639984/) |
| wind | [buojira](https://freesound.org/people/buojira/sounds/541094/) |
| night | [Vrymaa](https://freesound.org/people/Vrymaa/sounds/734642/) |
| river | [Pfannkuchn](https://freesound.org/people/Pfannkuchn/sounds/459407/) |
| axe | [xkeril](https://freesound.org/people/xkeril/sounds/753925/) |
| hammer | [wood_hammer_01.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/100-CC0-wood-metal-SFX/wood_hammer_01.ogg) |
| hammer2 | [wood_hammer_02.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/100-CC0-wood-metal-SFX/wood_hammer_02.ogg) |
| mine | [metal_hit_02.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/100-CC0-wood-metal-SFX/metal_hit_02.ogg) |
| stone | [item_stone_01.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/80-CC0-RPG-SFX/item_stone_01.ogg) |
| grass | [footstep_grass_000.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/kenney_impactsounds/Audio/footstep_grass_000.ogg) |
| blade | [blade_01.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/80-CC0-RPG-SFX/blade_01.ogg) |
| rifle | [machinegun_fire.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/warfork-cc0/sounds/weapons/machinegun_fire.ogg) |
| musket | [shot_01.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/25-CC0-bang-sfx/shot_01.ogg) |
| cannon | [cannon_02.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/25-CC0-bang-sfx/cannon_02.ogg) |
| blast | [explosion.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/100-CC0-SFX/explosion.ogg) |
| bow | [bow-twang-1.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/plinkfx/shoot/bow-twang-1.ogg) |
| arrow | [arrow-hit-1.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/plinkfx/hit/arrow-hit-1.ogg) |
| laser | [laserLarge_000.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/sci-fi-sounds/Audio/laserLarge_000.ogg) |
| order | [footstep_grass_004.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/kenney_impactsounds/Audio/footstep_grass_004.ogg) |
| crack | [wood_cracking_01.ogg](https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/100-CC0-wood-metal-SFX/wood_cracking_01.ogg) |

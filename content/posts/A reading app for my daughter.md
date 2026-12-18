---
date: 2026-12-15
title:
excerpt: "How I built a phonics game for my 3-year-old, with spelling and reading exercises shaped by my wife's teaching and rewards that keep a toddler coming back."
tags: []
---
I've been building a little game for my toddler to help her with spelling and reading. She's 3 and loves listening to me read books. She also knows all her letters and letter-sounds. My wife (an elementary school educator) has a specific way she likes to teach phonics to her students and the off-the-shelf apps don't meet her expectations. The other apps (like Khan Academy Kids) focus on letter sounds or don't effectively exercise the typical strategies educators use in their classrooms to teach kids how to read. 

I built it as a web app rather than an iOS app so I could iterate quickly. I am no designer and wasn’t totally sure what the end result was going to look like, so I wanted to be able to change things constantly without getting bogged down by App Store deployments. 

## The exercises

Kids start with CVC (consonant-vowel-consonant) words which encourage them to learn the sounds that vowels make (which are harder than consonants) and blend them into a real word. The app teaches kids both spelling and reading.

Spelling is the act of breaking up a word into its individual sounds and then assigning letters to those sounds. In the app, this shows up using words like `FAN`. In that exercise, we show the individual tiles for the word on screen, and the kid gets to find the correct letters from the tiles available. 

![spelling.png](/public/images/spelling.png)
FAN - this is a spelling lesson for the “a” vowel. The kid needs to find the letters by sounding out each individual sound. 

My kid would continue to spell the above word as “FN” instead of FAN. My wife says this is a common problem with kids, and the way to fix is by forcing kids to physically tap each letter and sound out the corresponding sound. 

![spelling-listen.gif](/public/images/spelling-listen.gif)
Tapping the blank tiles or making a mistake greys out all the tiles and forces the kid to sound out each sound individually. 

I got all the individual sounds from [Phonicademy](https://phonicademy.com/) and whenever the kid taps the tile the individual phonic sound plays. Hearing each sound on its own helps her break the word into the right number of sounds and remember the vowel in the middle.  

Reading is the reverse of spelling - it involves taking the letters, converting them to sounds and then blending them together. In this exercise, the kid needs to say the sound for each tile as they tap it, then drag the tiles together to combine the sounds. I noticed that my kid wouldn't say the full word after doing this, so I added a final step where she drags a slider across the whole word, which encourages her to say it all at once. Finally, she picks the picture that matches the word. 

![reading-exercise.gif](/public/images/reading-exercise.gif)
The reading exercise

## Making it engaging

Keeping a 3-year-old interested is no easy task. I had to make this game interesting so she'd want to play it often. This part was a lot of fun to build because I had to understand and think through actual psychology of what makes games rewarding.

![main.png](/public/images/main.png)
The main page of the game. Each player gets a character and each house represents a lesson. 

To make the app entertaining, I added a character that represents the kid and some nice visuals courtesy of [Kenney](https://kenney.nl/). Kids this age get attached to a character the same way they do to a favorite stuffie. Each house represents a lesson. You unlock houses (represented by its lights turning on) by completing the lesson in the previous house. 

I learned that there are different types of rewards that help make the game more enjoyable. For small wins like getting a particular exercise correct, the game uses small rewards like confetti effects. For larger accomplishments like completing a lesson, the game rewards them with stickers they can collect in a sticker book. And for long-lived rewards like completing a skill (several houses), the player accumulates a drop of water in a cup per lesson and can use a full cup of water to grow a tree in their garden.

![garden-pour.gif](/public/images/garden-pour.gif)
Using a full cup to grow a tree represents a long-running reward

## Expandability

As my kid works through the exercises, I want to be able to continue building more interesting lessons and exercises using the same framework. Structures such as the characters, the reward systems and the lesson framework, allow the game to be expandable because each is trivially additive.

I also allow for each lesson to be editable with an admin panel. This allows me to control words in lessons with ease. It also gives me control over smaller but important aspects of the games such as phonics sounds or word pronunciations by allowing me to upload my own version if needed.

![admin.png](/public/images/admin.png)
Lessons admin page

![admin-sounds.png](/public/images/admin-sounds.png)
Admin page to upload custom sounds

The strides my kiddo is making as she uses this custom application have been a treat to witness. I’m getting first-hand user feedback as I build this and the cost to iterate is cheap using Claude. I am already working on the next set of lessons (sentences!). I’ll post some more as I continue to iterate. 
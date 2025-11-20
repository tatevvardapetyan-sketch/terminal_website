# Vibe Coding – Terminal Website + Mario Mode

This project is a static “terminal website” built with **HTML, CSS, and JavaScript**.  
It simulates a mini shell in the browser and includes a simple **Mario-style platformer game** as a bonus mode.

---

## 1. Project Structure

```
project-folder/
├─ index.html
├─ styles.css
└─ main.js
```

- **index.html** — UI of the terminal and hidden Mario canvas  
- **styles.css** — Terminal styling (dark theme), hidden/visible screens  
- **main.js** — Core logic:
  - Fake filesystem
  - Shell commands
  - Autocomplete (Tab)
  - History navigation (Arrow keys)
  - Echo file writing
  - Mario game with physics, collisions, coins, blocks, etc.

---

## 2. How to Run (Mac Instructions)

### Open the project:
```bash
cd ~/Desktop/your-project-folder
```

### Start a local server:
```bash
python3 -m http.server 8000
```

### Open in browser:
```
http://localhost:8000
```

When done, stop the server with:
```
Ctrl + C
```

---

## 3. Terminal Features

### ✔ Supported Commands

| Command | Description |
|--------|-------------|
| `pwd` | Show current directory |
| `ls` | List folders & files |
| `cd <folder>` | Change directory (use `cd ..` to go up) |
| `mkdir <name>` | Create folder |
| `touch <name>` | Create file |
| `cat <file>` | Show file content |
| `echo "text" > file.txt` | Write text into a file (overwrites) |
| `help` | Show command list |
| `mario` | Enter Mario Mode |

---

### ✔ Fake Filesystem Structure

The filesystem exists **only in memory**, inside JavaScript:

```js
{
  "/": {
    home: {},
    projects: {},
    "notes.txt": "This is a sample file."
  }
}
```

Starting location after loading the page:
```
/
```

---

### ✔ Autocomplete (Tab)

- Type beginning of a command, press **Tab**  
  - `he` + Tab → `help`  
  - `ma` + Tab → `mario`  

- After a space, autocomplete files/folders  
  - `cat no` + Tab → `cat notes.txt`  

---

### ✔ Help Command Output

Typing `help` prints:

```
Available commands:
- pwd            : show the current folder (path)
- ls             : list folders and files in this folder
- cd <folder>    : move into a folder (or '..' to go up)
- mkdir <name>   : create a new folder in this folder
- touch <name>   : create a new empty file
- cat <file>     : show the contents of a file
- echo "txt" > f : write text into a file
- help           : show this list of commands
- mario          : start the Mario mini-game
```

---

### ✔ Command History (Arrow Keys)

- **↑**: Go to previous command  
- **↓**: Go forward in history / clear  
- Works like a real shell

---

## 4. Echo File Writing

### Without redirect:
```
echo "hello"
```
Prints:
```
hello
```

### With redirect:
```
echo "hello world" > hello.txt
```

Creates/overwrites `hello.txt` with:
```
hello world
```

### View it:
```
cat hello.txt
```

---

## 5. Mario Mode (Platformer Game)

Start Mario Mode:

```
mario
```

Exit Mario Mode:
```
Esc
```

### ✔ Controls

| Key | Action |
|-----|--------|
| ← / → | Move left/right |
| Space | Jump |
| Esc | Exit Mario Mode |

---

## 6. Mario Game Features

### ✔ Physics (Scaled 3×)
- Gravity  
- Jump force  
- Horizontal acceleration / friction  

Mario, blocks, coins, and the world are scaled **3× larger**, creating a bigger, more playful look.

---

### ✔ Blocks (Bricks + Question Blocks)

- `BLOCK_SIZE = 120` (3× original)
- Blocks positioned so Mario can:
  - Jump from ground → block  
  - Jump block → block  
- Even-index blocks = **question blocks**  
- Odd-index blocks = **brick blocks**

---

### ✔ Question Block Interaction

If Mario jumps & hits a question block **from below**:

- A **shiny coin** pops out  
- It floats up, falls down with gravity  
- If Mario touches it → he **collects the coin**

---

### ✔ Coins

- Rendered at 3× scale (radius = 30px)
- Shiny highlight
- Float upward then fall
- Collected via distance collision check
- Displayed on screen:

```
Coins: <number>
```

Top-right corner.

---

### ✔ Block Standing + Falling Off Correctly

- Mario can **stand** firmly on block tops  
- When walking off edges → he **falls naturally**  
- This uses improved “snap-to-platform” collision logic

---

### ✔ Reset on Falling Off Level

If Mario falls too far below the screen:
- He respawns at the start

---

## 7. Styling (CSS)

### Terminal UI
- Dark theme  
- Monospace font  
- Blinking cursor  

### Mario UI
- `.hidden` used to show/hide modes  
- Full-screen canvas inside `#mario-wrapper`  
- Sky-blue background  

---

## 8. Summary of Requirements ✔

### Terminal Features
- [x] Shell-like environment  
- [x] Commands (`pwd`, `ls`, `cd`, `mkdir`, `touch`, `cat`)  
- [x] `echo "text" > file.txt` (write text)  
- [x] Autocomplete (Tab)  
- [x] Command history (ArrowUp / ArrowDown)  
- [x] `help` with descriptions  
- [x] Mario Mode command  

### Mario Mode Features
- [x] Platformer character  
- [x] Gravity, jump, physics  
- [x] Bricks & question blocks  
- [x] Coins spawn when hitting question blocks  
- [x] Coins collectible  
- [x] Jump ground → block → block  
- [x] Stand + fall off blocks correctly  
- [x] 3× scale world  
- [x] Exit with Esc  

---

> Built during **Vibe Coding lessons** to practice fundamental web development (HTML/CSS/JS), shell simulation, and game physics using the Canvas API.


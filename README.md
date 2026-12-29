<img src="app/logo.svg" width="72" alt="">

# Freo - A Viewer for Creo Files

**A free, open source Windows viewer for PTC Creo Parametric files: parts (`.prt`), assemblies (`.asm`) and drawings (`.drw`), with the feature tree, sketches, dimensions and measuring.**

Our company, [Capplus Technologies](https://capplustech.com), made the switch from Creo to another CAD program. We didn't rebuild all of our models, especially for old legacy stuff. So, we kept a Creo license around so we could jump back into those old files without losing the feature tree. We built Freo as a way to convert and be able to view those old files with full access to the feature tree. This allowed us to stop paying for the Creo license we were using a couple of times a month at most.

**Convert your files while you still have a Creo license.** After that, viewing them needs no license.

*Not made by, connected with or endorsed by PTC. Creo and PTC are trademarks of PTC Inc.*

![Freo with the sample gearbox open](docs/screenshot.png)

## Features

- **Full feature tree.** See every feature in order, with its dimensions, settings, and what it depends on.
- **Assemblies.** Browse the assembly tree, search inside it, and double-click a part to open it.
- **Find the machine.** Search by file or folder name, show only assemblies, parts or drawings, and sort by size, name or date last saved.
- **Measure.** Get distances, angles, lengths, areas and diameters, with the X, Y and Z distances between two points.
- **Sketches.** Open the sketch behind a feature and measure its lines.
- **Hide and show.** Hide parts, show only one, or turn planes on and off.
- **Flat patterns and other versions.** Family table versions are converted too, up to 40 per file, and listed with the part.
- **Drawings.** View drawings as PDFs.
- **View styles.** Shaded, shaded with edges, translucent, hidden line and wireframe.
- **Your mouse controls.** Navigate like Onshape, Creo, SolidWorks or Fusion, with keyboard shortcuts.
- **Inches and millimeters.** See both, with your choice first.
- **Tabs, light and dark mode, and side panels you can resize or close.**
- **Open from anywhere.** Drag in an original Creo file you have converted, and Freo opens its copy.
- **STEP files.** Converted models also get a STEP file, for use in other CAD programs. The side panel has a button that shows it in File Explorer.
- **Private.** Everything stays on your computer. Nothing is uploaded.

| Every feature, with its dimensions | The sketch behind a feature |
|---|---|
| ![The feature tree of a gear, with its hub picked](docs/features.png) | ![The sketch of the holes in a gear](docs/sketch.png) |
| **Measure between holes, edges and faces** | **Convert whole folders, and choose what to save** |
| ![The distance between two holes](docs/measure.png) | ![The Convert window](docs/convert.png) |

## Start

1. Download the zip from **Releases**. Right-click it, choose **Properties**, tick **Unblock**, then extract it.
2. Double-click **Start.cmd**. A small sample gearbox opens, so you can try it right away.
3. Press **Convert…**, choose the folder with your Creo files, and press **Convert**. You can leave out STEP files, sketches, dimension pictures, drawings or family table sizes to save time or space, and add them later by converting the same folder again.

Only the computer that converts needs Creo. To share the result, copy the folder **without `work`** to another PC or a shared drive and run **Start.cmd** there.

## What you need

| To view | To convert |
|---|---|
| Windows 10 or 11 with Microsoft Edge | The same, plus Creo Parametric with a license |
| | **Creo.JS**, a free part of the Creo installer (*Customize → Application Features*) |

### Which Creo versions work

| Version | Converting |
|---|---|
| Creo 10.0.1, in English | Tested on an archive of 21,000 real files |
| Other versions from Creo 4 on | Should work if Creo.JS is installed, but not tested |
| Creo 3 and older, Pro/ENGINEER | No, as they have no Creo.JS |

This is the version installed on the computer, not the version a file was made in. Creo opens files from older versions, so old files are fine.

Tried Freo with another version? Please open an issue and say how it went, even if it just worked.

### Time and space

Our whole archive, 21,426 files in 944 folders, took 18 hours on an office PC and came to 30 GB, including 9 GB of STEP files. Most files take a second or a few. The largest, with hundreds of sketches, took about five minutes each. Creo is busy the whole time, so run large archives overnight.

If you download the source code instead of a release, install [Node.js](https://nodejs.org) 20 or newer to convert. Without it, Freo can still open converted files.

## Limits

- Nothing can be edited.
- Sketch constraints are not saved.
- Only the newest numbered save of each file is converted (`part.prt.12`, not `.11`).
- An assembly finds parts in its own folder. Parts kept in other folders are left out, and the assembly is marked as incomplete.
- Assemblies saved in an exploded view are shown put together.
- Cuts made in an assembly are not shown on its parts. The viewer says so, and the STEP file has them.
- Some files fail, usually because Creo itself cannot open them. For us that was about 1 in 90, mostly drawings that Creo could not open. The Convert window lists them.

**Keep your original Creo files.**

## Common questions

**Can I open Creo files without Creo?** Yes, once they are converted. Converting needs a computer with Creo and a license, one time. After that, any Windows PC can view them for free.

**I have a `.prt` or `.asm` file and never had Creo. Can Freo open it?** No. Someone with Creo has to convert it first.

**Can I still see the feature tree after my Creo license ends?** Yes, for every file you converted before it ended.

**Does it convert Creo to STEP in bulk?** Yes. It converts whole folders, and saves a STEP file for the parts and assemblies.

**Does it open Pro/ENGINEER (Pro/E) or Wildfire files?** Yes, if your version of Creo can open them.

**Does it open NX or Solid Edge `.prt` or `.asm` files?** No. They use the same file endings, but are different formats.

## How converting works

Freo copies the newest save of each file to its own `work` folder and starts your Creo on a hidden desktop. A script asks Creo for the details through Creo.JS. Your originals are only read. It works in batches and keeps what is finished, so you can stop and carry on later by converting the same folder again. If Creo is open, it waits for you to close it.

Nothing is sent over the internet. The Convert button talks to a small program that only answers your own computer.

## If something goes wrong

The Convert window checks Creo, its license, the disk and the folder before it starts, and says what is wrong. If a conversion fails, press **Copy details** and paste that into your report. It holds no designs, and leaves out user, computer and license server names, but it does name files and folders. Read it before you post it.

| What you see | What to do |
|---|---|
| Creo was not found | Set the `CREO_DIR` environment variable to its folder, for example `D:\PTC\Creo 10.0.1.0`, and start Freo again |
| Creo is here, but without Creo.JS | Run the Creo installer again: *Customize → Application Features → Creo.JS* |
| All licenses are in use | Close Creo on the computer it names. Converting needs one license for as long as it runs |
| License server not reached | Connect to the office network or VPN |
| Creo is waiting for an answer | Open Creo yourself, answer its question, close it and try again. Common the first time Creo is used on a computer |
| It waits because Creo is open | Save your work and close Creo. It carries on by itself |
| Windows warns before running it | The files are not signed. Unblock the zip before extracting it (step 1) |
| Security software complains | Starting Creo out of sight can look suspicious. Everything that runs is readable in this folder. Ask your IT team before allowing it |
| No **Convert…** button | You have the source code without Node.js. Use the release zip, or install Node.js 20 or newer |

## PTC's license

This project contains no PTC software. It uses the Creo.JS that comes with your own Creo, and does not read Creo's file format itself. Your agreement with PTC still applies to you, so read it before converting. In particular:

- Convert only your own files, for your own business. PTC's standard agreement restricts using Creo to provide services to others.
- Convert before your license ends. After that you may no longer use Creo, and may have to remove it.
- Do not pass on the `work` folder. During a conversion it holds a copy of PTC's Creo.JS files. They are deleted at the end, but may remain after a crash.

This is not legal advice.

## How it was made

Freo was built with [Claude](https://claude.com/claude-code), Anthropic's AI. Claude wrote all of the code. We decided what it should do and tried it on our own files. No outside developer has reviewed it, so check a few of your converted parts against Creo before you give up your license.

Freo is free and comes as is. Issues and suggestions are welcome, but we make machines, not software, so we can't promise support.

## For developers

No build step and nothing to install. `app/` is the viewer, `server.js` the local server, `convert/` the converter.

```
node server.js                          run it
node tools/make-sample.js               rebuild the sample
powershell -File tools/make-release.ps1 build the zip, with Node.js inside
```

## License

MIT, see [LICENSE](LICENSE). It includes [three.js](https://threejs.org) (MIT). Release zips also include Node.js, with its license next to it.

# Audio assets

Place audio files you have permission to use in this folder. MP3, OGG, M4A, and FLAC files can be used when the visitor's browser supports the format. Use lowercase ASCII kebab-case filenames, then set each version's audio field in /data/listening.json to a root-relative path such as /assets/audio/011-hero.flac.

When the prep and full versions share one recording, give both versions the same audio path. Set the prep cutoff with `endTime`, for example `{ "minutes": 1, "seconds": 30 }` for 1:30, or `{ "minutes": 0, "seconds": 90 }` to enter the total in seconds. The legacy `endSec` total-seconds field is also accepted.

Audio files are ignored by Git in this project, so upload them to the static host separately when deploying. Player controls stay disabled until a valid audio path is provided.

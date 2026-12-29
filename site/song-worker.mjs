import {synthSong} from './song.mjs';
self.onmessage=()=>{const {L,R}=synthSong();self.postMessage({L,R},[L.buffer,R.buffer]);};

import { _decorator, Component, director, Node } from 'cc';
import { Globals } from './Globals.ts';
const { ccclass, property } = _decorator;

// 场景跳转
@ccclass('Start')
export class Start extends Component {
    start() {
        
        Globals.init().then(() => {
            this.scheduleOnce(() => {
                director.loadScene('Home');
            }, 2);
        })
    }

    update(deltaTime: number) {
        
    }
}



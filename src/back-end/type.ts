export interface Bangumi {
    season_id: number;
    media_id: number;
    title: string;
    season_type_name?: string;
    all_tags?: string[];
    [key: string]: any; 
}
interface SteamOwnedGamesResponse {
    response: {
        game_count: number;     
        games: SteamGame[];     
    };
}
interface SteamGame {
    appid: number;                
    name: string;                  
    playtime_forever: number;       
    img_icon_url: string;           
    has_community_visible_stats?: boolean; 
    playtime_windows_forever?: number;     
    playtime_mac_forever?: number;         
    playtime_linux_forever?: number;       
    rtime_last_played?: number;            
    content_descriptorids?: number[];      
}
interface data{
    currentPage:number,
    totalPages:number,
    totalArticles:number,
    data:string[];
}
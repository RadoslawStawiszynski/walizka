import type { WeatherProvider } from './weather';
import { MockWeatherProvider } from './weather';

/**
 * The single place where the weather source is chosen.
 * To use a real API, implement `WeatherProvider` and return it here (see README, section "Pogoda").
 */
export const weatherProvider: WeatherProvider = new MockWeatherProvider();

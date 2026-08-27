import { ProviderParser } from "../parsers/BaseParser";
import { GenericTransactionParser } from "../parsers/GenericTransactionParser";
import { PhonePeParser } from "../parsers/PhonePeParser";
import { GenericUpiParser } from "../parsers/GenericUpiParser";

export class TransactionSourceDetector {
  private static parsers: ProviderParser[] = [
    new PhonePeParser(),
    new GenericUpiParser(),
    new GenericTransactionParser()
  ];

  static register(parser: ProviderParser) {
    this.parsers.push(parser);
  }

  static detect(text: string): string {
    let bestParser: ProviderParser | null = null;
    let maxScore = -1;

    for (const parser of this.parsers) {
      const score = parser.detect(text);
      if (score > maxScore) {
        maxScore = score;
        bestParser = parser;
      }
    }
    
    return bestParser ? bestParser.id : "generic";
  }

  static getParser(sourceId: string): ProviderParser {
    return this.parsers.find(p => p.id === sourceId) || new GenericTransactionParser();
  }
}

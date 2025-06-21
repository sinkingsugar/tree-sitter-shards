module.exports = grammar({
  name: 'shards',

  extras: $ => [
    /\s/,
    $.comment,
    ',', // Commas are optional whitespace in Shards
  ],

  conflicts: $ => [
    [$.table, $.shards_block],
    [$.take_seq, $.table_key],
    [$.take_table, $.table_key],
  ],

  rules: {
    // Program is the root - just a sequence of statements
    program: $ => repeat($._statement),

    _statement: $ => choice(
      $.assignment,
      $.pipeline,
    ),

    // Comments - semicolon to end of line
    comment: $ => token(seq(';', /.*/)),

    // Assignment: value = var, value >= var, etc.
    assignment: $ => prec.right(seq(
      $.pipeline,
      $.assign_op,
      $.var_name,
      optional('|')
    )),

    assign_op: $ => choice('=', '>=', '>>', '>'),

    // Pipeline - the core: value | Shard | Shard(params) | etc.
    pipeline: $ => prec.left(seq(
      optional('|'),
      $._block,
      repeat(seq('|', $._block))
    )),

    // Block - any single element in a pipeline
    _block: $ => choice(
      $.func_call,        // @include("file")
      $.eval_expr,        // #(expression)
      $.expr,             // (expression)
      $.shard_call,       // Log, Math.Add(1), etc.
      $.take_table,       // var:key:key2
      $.take_seq,         // var:1:2
      $.literal,          // strings, numbers, etc.
      $.var_name,         // variable references
      $.shards_block,     // { ... }
    ),

    // Value - for use in tables and other contexts where take_* isn't valid
    _value: $ => choice(
      $.func_call,        // @include("file")
      $.eval_expr,        // #(expression)
      $.expr,             // (expression)
      $.shard_call,       // Log, Math.Add(1), etc.
      $.literal,          // strings, numbers, etc.
      $.var_name,         // variable references
      $.shards_block,     // { ... }
    ),

    // Function calls with @ prefix - @include, @define, @wire, etc.
    func_call: $ => prec.right(seq(
      '@',
      $.var_name,
      optional($.params)
    )),

    // Eval expressions #(...)
    eval_expr: $ => seq('#', $.parens),

    // Regular expressions (...)
    expr: $ => $.parens,

    // Parentheses containing pipeline
    parens: $ => seq('(', repeat($._statement), ')'),

    // Shard calls - Log, Math.Add(1), Assert.Is(true), etc.
    shard_call: $ => prec.right(seq(
      $.shard_name,
      optional($.params)
    )),

    // Shard names - uppercase, can have dots for namespaces
    shard_name: $ => /[A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)*/,

    // Parameters in parentheses
    params: $ => seq(
      '(',
      repeat($.param),
      ')'
    ),

    // Individual parameter - either named (Name: value) or positional
    param: $ => choice(
      seq($.param_name, $._value),  // Named: Name: value
      $._value                      // Positional
    ),

    // Parameter name - uppercase with colon
    param_name: $ => token(seq(/[A-Z][A-Za-z0-9]*/, ':')),

    // Shards blocks {...}
    shards_block: $ => seq(
      '{',
      repeat($._statement),
      '}'
    ),

    // Take table - var:key:key2 (no spaces)
    take_table: $ => token(seq(
      /[a-z_$][A-Za-z0-9_.-]*(?:\/[a-z_$][A-Za-z0-9_.-]*)*/,
      repeat1(seq(':', /[A-Za-z_*][A-Za-z0-9_.-]*/))
    )),

    // Take sequence - var:1:2 (no spaces)
    take_seq: $ => token(seq(
      /[a-z_$][A-Za-z0-9_.-]*(?:\/[a-z_$][A-Za-z0-9_.-]*)*/,
      repeat1(seq(':', /\d+/))
    )),

    // All literal types
    literal: $ => choice(
      $.string,
      $.number,
      $.boolean,
      $.null,
      $.sequence,
      $.table,
      $.enum,
    ),

    // Strings
    string: $ => choice(
      $.simple_string,
      $.complex_string,
    ),

    simple_string: $ => token(seq(
      '"',
      repeat(choice(
        seq('\\', /./),
        /[^"]/
      )),
      '"'
    )),

    complex_string: $ => token(seq(
      '"""',
      repeat(/[^"]/),
      '"""'
    )),

    // Numbers
    number: $ => choice(
      $.hex_number,
      $.float,
      $.integer,
    ),

    hex_number: $ => token(seq('0x', /[0-9a-fA-F]+/)),
    
    float: $ => token(seq(
      optional(choice('+', '-', '~')),
      /\d+/,
      '.',
      /\d+/
    )),
    
    integer: $ => token(seq(
      optional(choice('+', '-', '~')),
      /\d+/
    )),

    // Booleans and null
    boolean: $ => choice('true', 'false'),
    null: $ => choice('none', 'null'),

    // Sequences [item1 item2 ...]
    sequence: $ => seq(
      '[',
      repeat($._value),
      ']'
    ),

    // Tables {key: value key2: value2} - higher precedence than shards blocks
    table: $ => prec(2, seq(
      '{',
      optional(seq(
        $.table_entry,
        repeat(seq(optional(','), $.table_entry))
      )),
      '}'
    )),

    table_entry: $ => seq(
      $.table_key,
      $._value
    ),

    table_key: $ => choice(
      seq($.null, ':'),
      seq($.identifier, ':'),
      seq($.var_name, ':'),
      seq($.string, ':'),
      seq($.number, ':'),
    ),

    // Enums - UPPER::variant
    enum: $ => token(seq(
      /[A-Z][A-Za-z0-9]*/,
      '::',
      /[A-Za-z0-9]+/
    )),

    // Variable names - lowercase, can have namespaces with /
    var_name: $ => seq(
      $.low_iden,
      repeat(seq('/', $.low_iden))
    ),

    // Lowercase identifiers
    low_iden: $ => token(choice(
      seq(
        optional('_'),
        /[a-z]/,
        /[A-Za-z0-9_.-]*/
      ),
      seq(
        '$',
        /[A-Za-z0-9]/,
        /[A-Za-z0-9_.-]*/
      )
    )),

    // General identifiers
    identifier: $ => token(seq(
      choice(/[A-Za-z]/, '_', '*'),
      /[A-Za-z0-9_.-]*/
    )),
  }
});